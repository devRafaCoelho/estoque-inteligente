import { createPrivateKey, type KeyObject } from 'node:crypto';
import { SignJWT } from 'jose';
import { z } from 'zod';
import type { EventLogger } from '../../../../../shared/logging/logger.js';
import type { FcmGateway } from '../../../application/ports/push-devices.js';
import type {
  PushMessage,
  PushResult,
} from '../../../application/ports/push-gateway.js';

const TIMEOUT_MS = 5000;
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const RENEW_MARGIN_MS = 60_000;
/** Canal criado pelo app Android. */
const ANDROID_CHANNEL = 'alerts';

const AccountSchema = z.object({
  project_id: z.string().regex(/^[a-z0-9-]+$/),
  client_email: z.string().min(1),
  private_key: z.string().min(1),
});
const TokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive(),
});
const ErrorSchema = z.object({
  error: z.object({
    message: z.string().optional(),
    details: z.array(z.object({ errorCode: z.string().optional() })).optional(),
  }),
});

interface Account {
  projectId: string;
  email: string;
  key: KeyObject;
}

class OAuthError extends Error {
  constructor(readonly code: number) {
    super('FCM OAuth');
  }
}

/** Aceita o JSON da conta de serviço puro ou em base64. */
function parseAccount(raw: string): Account {
  const text = raw.trim().startsWith('{')
    ? raw
    : Buffer.from(raw, 'base64').toString('utf8');
  const account = AccountSchema.parse(JSON.parse(text));
  const key = createPrivateKey(account.private_key.replace(/\n/g, '\n'));
  if (key.asymmetricKeyType !== 'rsa') throw new Error('FCM key');
  return { projectId: account.project_id, email: account.client_email, key };
}

async function isGone(res: Response): Promise<boolean> {
  const parsed = ErrorSchema.safeParse(await res.json().catch(() => null));
  if (!parsed.success) return false;
  const { message = '', details = [] } = parsed.data.error;
  const codes = details.map((d) => d.errorCode);
  if (codes.includes('UNREGISTERED')) return true;
  if (codes.includes('SENDER_ID_MISMATCH')) return true;
  // Um 400 também pode vir de uma mensagem malformada; só o token inválido remove.
  return res.status === 400 && /registration token/i.test(message);
}

/** Envio pela API HTTP v1 do FCM. */
export class HttpFcmGateway implements FcmGateway {
  private readonly account: Account | null;
  private access: { token: string; expiresAt: number } | null = null;
  private pending: Promise<string> | null = null;

  constructor(
    serviceAccount: string,
    logger: EventLogger,
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
    private readonly now: () => number = Date.now,
  ) {
    this.account = HttpFcmGateway.load(serviceAccount, logger);
  }

  get available(): boolean {
    return this.account !== null;
  }

  async send(token: string, message: PushMessage): Promise<PushResult> {
    if (!this.account) return { status: 'failed', code: null };
    try {
      const access = await this.accessToken(this.account);
      const res = await this.fetcher(
        `https://fcm.googleapis.com/v1/projects/${this.account.projectId}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${access}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token,
              notification: { title: message.title, body: message.body },
              data: Object.fromEntries(
                Object.entries(message.data).map(([k, v]) => [k, String(v)]),
              ),
              android: {
                priority: 'HIGH',
                notification: { tag: message.tag, channel_id: ANDROID_CHANNEL },
              },
            },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      if (res.ok) return { status: 'delivered' };
      if (res.status === 401) this.access = null;
      return (await isGone(res))
        ? { status: 'expired' }
        : { status: 'failed', code: res.status };
    } catch (error) {
      return {
        status: 'failed',
        code: error instanceof OAuthError ? error.code : null,
      };
    }
  }

  private async accessToken(account: Account): Promise<string> {
    if (this.access && this.access.expiresAt > this.now()) {
      return this.access.token;
    }
    // Envios simultâneos compartilham a mesma troca de token.
    this.pending ??= this.exchange(account).finally(() => {
      this.pending = null;
    });
    return this.pending;
  }

  private async exchange({ email, key }: Account): Promise<string> {
    const issuedAt = Math.floor(this.now() / 1000);
    const assertion = await new SignJWT({ scope: SCOPE })
      .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
      .setIssuer(email)
      .setAudience(TOKEN_URL)
      .setIssuedAt(issuedAt)
      .setExpirationTime(issuedAt + 3600)
      .sign(key);
    const res = await this.fetcher(TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw new OAuthError(res.status);
    const body = TokenSchema.parse(await res.json());
    this.access = {
      token: body.access_token,
      expiresAt: this.now() + body.expires_in * 1000 - RENEW_MARGIN_MS,
    };
    return body.access_token;
  }

  /** Credencial inválida desliga o FCM sem impedir a subida. */
  private static load(raw: string, logger: EventLogger): Account | null {
    if (!raw.trim()) return null;
    try {
      return parseAccount(raw);
    } catch {
      logger.warn(
        { event: 'notifications.fcm_disabled' },
        'notifications.fcm_disabled',
      );
      return null;
    }
  }
}
