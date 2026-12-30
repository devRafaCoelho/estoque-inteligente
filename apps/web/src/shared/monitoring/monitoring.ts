import type { ErrorReporter, ErrorTags } from './scrub';

export type { ErrorReporter, ErrorTags };

let reporter: Promise<ErrorReporter | null> | null = null;

/** Sem DSN, nada é carregado. */
export function initMonitoring(
  dsn: string | undefined,
  load: (dsn: string) => Promise<ErrorReporter> = async (value) =>
    (await import('./sentry')).startSentry(value),
): boolean {
  const trimmed = dsn?.trim();
  if (!trimmed) return false;
  reporter = load(trimmed).catch(() => null);
  return true;
}

export function reportError(error: unknown, tags?: ErrorTags): void {
  void reporter?.then((r) => r?.capture(error, tags));
}
