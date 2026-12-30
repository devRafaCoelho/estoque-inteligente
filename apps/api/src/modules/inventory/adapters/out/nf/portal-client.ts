import { traced } from '../../../../../shared/telemetry/tracing.js';
import { NfCollectionError } from '../../../domain/errors.js';

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export const PORTAL_FETCH = Symbol('PORTAL_FETCH');

export interface PortalPolicy {
  /** Domínio da fazenda estadual; subdomínios também valem. */
  domain: string;
  allowHttp?: boolean;
}

export type CookieJar = Map<string, string>;

export interface PortalResponse {
  status: number;
  text: string;
  url: string;
}

const MAX_REDIRECTS = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);

const failure = () =>
  new NfCollectionError(
    'nf_fetch_failed',
    'Não consegui consultar a nota no portal da SEFAZ. Tente a foto da nota.',
  );

/** Cliente HTTP que só alcança os portais oficiais de uma UF. */
export class PortalClient {
  constructor(
    private readonly policy: PortalPolicy,
    private readonly fetcher: FetchLike = fetch,
    private readonly timeoutMs = 20_000,
  ) {}

  /** Devolve o endereço normalizado, ou `null` se estiver fora da lista. */
  allowed(raw: string | null | undefined): string | null {
    if (!raw || !URL.canParse(raw)) return null;
    const url = new URL(raw);
    const { domain, allowHttp } = this.policy;
    const protocolOk =
      url.protocol === 'https:' || (allowHttp && url.protocol === 'http:');
    const hostOk =
      url.hostname === domain || url.hostname.endsWith(`.${domain}`);
    // `URL` deixa `port` vazio para a porta padrão do protocolo.
    return protocolOk && hostOk && !url.port && !url.username && !url.password
      ? url.href
      : null;
  }

  async request(
    target: string,
    options: { form?: string; cookies?: CookieJar; referer?: string } = {},
  ): Promise<PortalResponse> {
    return traced(
      'sefaz.request',
      {
        type: 'client',
        // O domínio vem da configuração, não do endereço recebido.
        attributes: {
          'peer.service': 'sefaz',
          'server.address': this.policy.domain,
        },
        failure: () => 'nf_fetch_failed',
      },
      async (span) => {
        const res = await this.send(target, options);
        span.set({ 'http.response.status_code': res.status });
        if (res.status >= 500) span.fail(String(res.status));
        return res;
      },
    );
  }

  private async send(
    target: string,
    options: { form?: string; cookies?: CookieJar; referer?: string },
  ): Promise<PortalResponse> {
    const cookies = options.cookies ?? new Map<string, string>();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      let url = this.allowed(target);
      let form = options.form;
      for (let hop = 0; url && hop <= MAX_REDIRECTS; hop++) {
        const headers: Record<string, string> = {
          'User-Agent':
            'Mozilla/5.0 (compatible; EstoqueInteligente/1.0; +https://github.com/devRafaCoelho)',
          Accept:
            'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'pt-BR,pt;q=0.9',
        };
        if (cookies.size) {
          headers.Cookie = [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
        }
        if (options.referer) headers.Referer = options.referer;
        if (form !== undefined) {
          headers['Content-Type'] = 'application/x-www-form-urlencoded';
        }

        const res = await this.fetcher(url, {
          method: form === undefined ? 'GET' : 'POST',
          headers,
          body: form,
          redirect: 'manual',
          signal: controller.signal,
        });
        for (const raw of res.headers.getSetCookie()) {
          const pair = raw.split(';')[0] ?? '';
          const eq = pair.indexOf('=');
          if (eq > 0) {
            cookies.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
          }
        }

        const location = res.headers.get('location');
        if (REDIRECTS.has(res.status) && location) {
          await res.body?.cancel();
          if (res.status < 307) form = undefined;
          url = this.allowed(new URL(location, url).href);
          continue;
        }
        return { status: res.status, text: await readLimited(res), url };
      }
      throw failure();
    } catch {
      // A mensagem original pode conter o endereço da nota.
      throw failure();
    } finally {
      clearTimeout(timer);
    }
  }
}

async function readLimited(res: Response): Promise<string> {
  if (Number(res.headers.get('content-length')) > MAX_BYTES) {
    await res.body?.cancel();
    throw failure();
  }
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw failure();
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}
