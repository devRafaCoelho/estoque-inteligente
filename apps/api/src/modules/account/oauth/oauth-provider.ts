import {
  createRemoteJWKSet,
  jwtVerify,
  type JWTPayload,
  type JWTVerifyGetKey,
} from 'jose';
import { AccountError } from '../account.errors.js';

export type SocialProvider = 'google' | 'apple';

export interface OAuthProfile {
  provider: SocialProvider;
  providerUserId: string;
  email: string | null;
  emailVerified: boolean;
  name: string | null;
  avatarUrl: string | null;
}

/** Dados que o cliente envia junto com o token. */
export interface OAuthHints {
  fullName?: string | null;
}

/** Estratégia de verificação de um provedor de login social. */
export interface OAuthProvider {
  readonly name: SocialProvider;
  verify(idToken: string, hints?: OAuthHints): Promise<OAuthProfile>;
}

export const OAUTH_PROVIDERS = Symbol('OAUTH_PROVIDERS');

export type KeySet = JWTVerifyGetKey;

export const remoteKeys = (url: string) =>
  createRemoteJWKSet(new URL(url), { timeoutDuration: 10_000 });

export const claim = (value: unknown) =>
  typeof value === 'string' && value ? value : null;

/** A Apple às vezes envia o booleano como texto. */
export const flag = (value: unknown) => value === true || value === 'true';

/** Confere assinatura, emissor, destinatário e validade de um ID token. */
export async function verifyIdToken(
  idToken: string,
  options: {
    label: string;
    clientId: string | null;
    issuer: string | string[];
    keys: KeySet;
    clockTolerance?: number;
  },
): Promise<JWTPayload & { sub: string }> {
  const { label, clientId, issuer, keys, clockTolerance } = options;
  if (!clientId) {
    throw new AccountError(
      'unavailable',
      `Login com ${label} não configurado no servidor`,
    );
  }
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(idToken, keys, {
      algorithms: ['RS256'],
      issuer,
      audience: clientId,
      requiredClaims: ['exp'],
      clockTolerance,
    }));
  } catch {
    // Inclui falha ao buscar as chaves: o web repete chamadas em 503.
    throw new AccountError(
      'unauthenticated',
      `Token ${label} inválido ou expirado`,
    );
  }
  if (!payload.sub)
    throw new AccountError('unauthenticated', `Token ${label} inválido`);
  return { ...payload, sub: payload.sub };
}
