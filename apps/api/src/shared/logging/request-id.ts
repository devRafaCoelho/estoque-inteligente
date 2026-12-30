import { randomUUID } from 'node:crypto';

export const REQUEST_ID_HEADER = 'X-Request-Id';

const SAFE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/** Reaproveita o id recebido quando é seguro; senão gera um novo. */
export function resolveRequestId(received: unknown, fallback?: string): string {
  return typeof received === 'string' && SAFE_ID.test(received)
    ? received
    : (fallback ?? randomUUID());
}

const SHARED_LINK = /(\/shares\/+public\/+)[^/]+/i;

/** Caminho para o log, sem o token de links compartilhados. */
export function loggablePath(url: string | undefined): string {
  return pathOf(url).replace(SHARED_LINK, '$1:token');
}

/** Caminho da URL sem a query string, que pode conter dados sensíveis. */
export function pathOf(url: string | undefined): string {
  return (url ?? '/').split('?')[0] || '/';
}
