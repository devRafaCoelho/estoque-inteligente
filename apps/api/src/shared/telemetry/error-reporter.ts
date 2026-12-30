import { randomUUID } from 'node:crypto';
import { safeErrorMessage, safeErrorName } from './sanitize.js';

export interface ErrorContext {
  route: string;
  method: string;
  requestId?: string;
  traceId?: string;
  spanId?: string;
}

interface Frame {
  function?: string;
  filename: string;
  lineno: number;
  colno: number;
  in_app: boolean;
}

const FRAME = /^\s*at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/;
const MAX_FRAMES = 40;
const MAX_PER_MINUTE = 20;

/** Só as linhas da pilha: o cabeçalho repete a mensagem original. */
export function parseStack(stack: string | undefined): Frame[] {
  const frames: Frame[] = [];
  for (const line of (stack ?? '').split('\n')) {
    const [, fn, file, lineno, colno] = FRAME.exec(line) ?? [];
    if (!file) continue;
    const filename = file.replace(/^file:\/\/\/?/, '').replaceAll('\\', '/');
    const start = filename.search(/(?:^|\/)(node_modules|dist|src)\//);
    frames.push({
      function: fn,
      filename: start < 0 ? filename : filename.slice(start),
      lineno: Number(lineno),
      colno: Number(colno),
      in_app: !/node_modules|^node:/.test(filename),
    });
    if (frames.length === MAX_FRAMES) break;
  }
  // O Sentry espera o quadro mais antigo primeiro.
  return frames.reverse();
}

function stackOf(error: unknown): string {
  if (!(error instanceof Error) || !error.stack) return '';
  const at = error.message ? error.stack.indexOf(error.message) : -1;
  return at < 0 ? error.stack : error.stack.slice(at + error.message.length);
}

/** Envia erros inesperados ao Sentry pelo protocolo de envelope. */
export class ErrorReporter {
  private readonly target: { url: string; key: string } | null;
  private readonly pending = new Set<Promise<void>>();
  private windowStart = 0;
  private sent = 0;

  constructor(
    dsn: string | null,
    private readonly environment: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    if (!dsn) {
      this.target = null;
      return;
    }
    const url = new URL(dsn);
    const parts = url.pathname.split('/').filter(Boolean);
    const project = parts.pop();
    const prefix = parts.map((part) => `/${part}`).join('');
    this.target = {
      url: `${url.origin}${prefix}/api/${project}/envelope/`,
      key: url.username,
    };
  }

  /** Não espera a resposta nem lança erros. */
  report(error: unknown, ctx: ErrorContext): void {
    if (!this.target || !this.allow()) return;
    try {
      const sending = this.send(this.target, this.envelope(error, ctx));
      this.pending.add(sending);
      void sending.finally(() => this.pending.delete(sending));
    } catch {
      // Relatar um erro nunca pode causar outro.
    }
  }

  onApplicationShutdown(): Promise<void> {
    return this.flush();
  }

  async flush(): Promise<void> {
    await Promise.allSettled(this.pending);
  }

  /** Protege a cota gratuita numa sequência de falhas. */
  private allow(): boolean {
    const now = Date.now();
    if (now - this.windowStart >= 60_000) {
      this.windowStart = now;
      this.sent = 0;
    }
    return ++this.sent <= MAX_PER_MINUTE;
  }

  private envelope(error: unknown, ctx: ErrorContext): string {
    const id = randomUUID().replaceAll('-', '');
    const event = {
      event_id: id,
      timestamp: Date.now() / 1000,
      platform: 'node',
      level: 'error',
      environment: this.environment,
      transaction: `${ctx.method} ${ctx.route}`,
      exception: {
        values: [
          {
            type: safeErrorName(error),
            value: safeErrorMessage(error),
            stacktrace: {
              frames: parseStack(stackOf(error)),
            },
          },
        ],
      },
      tags: {
        route: ctx.route,
        ...(ctx.requestId && { request_id: ctx.requestId }),
        ...(ctx.traceId && { trace_id: ctx.traceId }),
      },
      ...(ctx.traceId &&
        ctx.spanId && {
          contexts: {
            trace: { trace_id: ctx.traceId, span_id: ctx.spanId },
          },
        }),
    };
    return [
      { event_id: id, sent_at: new Date().toISOString() },
      { type: 'event' },
      event,
    ]
      .map((part) => JSON.stringify(part))
      .join('\n');
  }

  private async send(target: { url: string; key: string }, body: string) {
    try {
      const res = await this.fetcher(target.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-sentry-envelope',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_client=estoque-inteligente/1.0, sentry_key=${target.key}`,
        },
        body,
        signal: AbortSignal.timeout(3_000),
      });
      await res.body?.cancel();
    } catch {
      // O erro já está no log.
    }
  }
}
