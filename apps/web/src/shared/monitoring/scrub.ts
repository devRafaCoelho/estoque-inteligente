export type ErrorTags = Record<string, string>;

export interface ErrorReporter {
  capture(error: unknown, tags?: ErrorTags): void;
}

const TOKEN_PATHS = /(\/(?:lista-compartilhada|shares\/public)\/)[^/?#\s]+/g;
const QUERY = /((?:https?:\/\/|\/)[^\s?#]*)[?#][^\s]*/g;

/** Remove query strings e tokens que viajam no caminho da URL. */
export function scrubUrl(value: string): string {
  return value.replace(QUERY, '$1').replace(TOKEN_PATHS, '$1[token]');
}

interface ScrubbableEvent {
  user?: unknown;
  request?: { url?: string };
  transaction?: string;
  breadcrumbs?: ScrubbableBreadcrumb[];
}
interface ScrubbableBreadcrumb {
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
}

export function scrubBreadcrumb<T extends ScrubbableBreadcrumb>(
  crumb: T,
): T | null {
  // O console e os cliques podem carregar conteúdo digitado.
  if (crumb.category === 'console' || crumb.category?.startsWith('ui.')) {
    return null;
  }
  if (crumb.message) crumb.message = scrubUrl(crumb.message);
  for (const key of ['url', 'from', 'to']) {
    const value = crumb.data?.[key];
    if (crumb.data && typeof value === 'string') {
      crumb.data[key] = scrubUrl(value);
    }
  }
  return crumb;
}

export function scrubEvent<T extends ScrubbableEvent>(event: T): T {
  delete event.user;
  if (event.request) {
    event.request = event.request.url
      ? { url: scrubUrl(event.request.url) }
      : {};
  }
  if (event.transaction) event.transaction = scrubUrl(event.transaction);
  if (event.breadcrumbs) {
    event.breadcrumbs = event.breadcrumbs
      .map(scrubBreadcrumb)
      .filter((crumb) => crumb !== null);
  }
  return event;
}
