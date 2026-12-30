import type { ZodType } from 'zod';
import { reportError, type ErrorTags } from '../monitoring/monitoring';
import { ApiError } from './errors';
import { connectivity } from '../../platform/network';
import { clearStoredSession, getToken } from './session-store';

export type QueryParams = Record<
  string,
  string | number | boolean | null | undefined
>;

export interface RequestOptions {
  query?: QueryParams;
  headers?: Record<string, string>;
  idempotencyKey?: string;
}

interface ClientDeps {
  baseUrl: string;
  fetcher: typeof fetch;
  token: () => string | null;
  onUnauthorized: () => void;
  report: (error: unknown, tags?: ErrorTags) => void;
  onReachable?: (reachable: boolean) => void;
}

// Nessas rotas, 401 significa credencial inválida.
const CREDENTIAL_PATHS =
  /^\/api\/auth\/(login|register|google|apple|forgot-password|reset-password)/;

export function withQuery(path: string, query: QueryParams = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    const text = value == null ? '' : String(value).trim();
    if (text) params.set(key, text);
  }
  const search = params.toString();
  return search ? `${path}?${search}` : path;
}

function parseBody(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function createApiClient(deps: ClientDeps) {
  async function request<T>(
    method: string,
    path: string,
    schema: ZodType<T>,
    body?: unknown,
    options: RequestOptions = {},
  ): Promise<T> {
    const isForm = body instanceof FormData;
    const headers: Record<string, string> = {
      Accept: 'application/json, application/problem+json',
      ...options.headers,
    };
    if (body !== undefined && !isForm) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.idempotencyKey) {
      headers['Idempotency-Key'] = options.idempotencyKey;
    }
    const token = deps.token();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    let text: string;
    try {
      response = await deps.fetcher(
        deps.baseUrl + withQuery(path, options.query),
        {
          method,
          headers,
          body:
            body === undefined
              ? undefined
              : isForm
                ? body
                : JSON.stringify(body),
        },
      );
      text = await response.text();
    } catch {
      deps.onReachable?.(false);
      throw new ApiError(
        'Sem conexão com o servidor. Verifique a internet e tente novamente.',
        0,
        { kind: 'network' },
      );
    }

    const payload = parseBody(text);
    // Um 502 com `code` vem da própria API, que segue acessível.
    const unavailable =
      [502, 503, 504].includes(response.status) &&
      !ApiError.fromResponse(response.status, payload).extensions.code;
    deps.onReachable?.(!unavailable);
    const requestId = response.headers.get('x-request-id') ?? undefined;
    if (!response.ok) {
      if (response.status === 401 && !CREDENTIAL_PATHS.test(path)) {
        deps.onUnauthorized();
      }
      throw ApiError.fromResponse(response.status, payload, requestId);
    }

    const parsed = schema.safeParse(payload);
    if (!parsed.success) {
      const fields = parsed.error.issues
        .slice(0, 5)
        .map((issue) => issue.path.join('.'))
        .join(', ');
      const error = new ApiError(
        'O servidor respondeu de forma inesperada. Recarregue a página e tente novamente.',
        response.status,
        { kind: 'contract', requestId },
      );
      deps.report(
        new Error(`Resposta fora do contrato em ${method}: ${fields}`),
        {
          ...(requestId && { requestId }),
        },
      );
      throw error;
    }
    return parsed.data;
  }

  return {
    get: <T>(path: string, schema: ZodType<T>, options?: RequestOptions) =>
      request('GET', path, schema, undefined, options),
    post: <T>(
      path: string,
      schema: ZodType<T>,
      body?: unknown,
      options?: RequestOptions,
    ) => request('POST', path, schema, body, options),
    patch: <T>(
      path: string,
      schema: ZodType<T>,
      body: unknown,
      options?: RequestOptions,
    ) => request('PATCH', path, schema, body, options),
    delete: <T>(path: string, schema: ZodType<T>, options?: RequestOptions) =>
      request('DELETE', path, schema, undefined, options),
  };
}

const PUBLIC_PAGES =
  /^\/(login|cadastro|esqueci-senha|resetar-senha|lista-compartilhada)/;

export const api = createApiClient({
  baseUrl: (import.meta.env.VITE_API_BASE_URL ?? '').trim(),
  fetcher: (input, init) => fetch(input, init),
  token: getToken,
  onUnauthorized: () => {
    clearStoredSession();
    if (!PUBLIC_PAGES.test(window.location.pathname)) {
      window.location.assign('/login');
    }
  },
  report: reportError,
  onReachable: connectivity.report,
});
