import {
  logs,
  ROOT_CONTEXT,
  SeverityNumber,
  trace,
  TraceFlags,
  type Attributes,
} from '@opentelemetry/api';
import { scrub } from './sanitize.js';
import { activeRoute, SERVICE_NAME, telemetryEnabled } from './tracing.js';

const SEVERITY: Record<number, [SeverityNumber, string]> = {
  10: [SeverityNumber.TRACE, 'trace'],
  20: [SeverityNumber.DEBUG, 'debug'],
  30: [SeverityNumber.INFO, 'info'],
  40: [SeverityNumber.WARN, 'warn'],
  50: [SeverityNumber.ERROR, 'error'],
  60: [SeverityNumber.FATAL, 'fatal'],
};

const SKIPPED = new Set([
  'level',
  'time',
  'msg',
  'service',
  'traceId',
  'spanId',
]);
const ID_FIELD = /Id$/;
const SAFE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

/** Copia uma linha do pino para o OpenTelemetry. Nunca lança erros. */
export function exportLog(line: string): string {
  if (!telemetryEnabled()) return line;
  try {
    const entry = JSON.parse(line) as Record<string, unknown>;
    const attributes: Attributes = {};
    for (const [key, value] of Object.entries(entry)) {
      if (SKIPPED.has(key)) continue;
      if (typeof value === 'number' || typeof value === 'boolean') {
        attributes[key] = value;
      } else if (typeof value === 'string') {
        attributes[key] =
          ID_FIELD.test(key) && SAFE_ID.test(value) ? value : scrub(value);
      }
    }
    if ('route' in attributes) {
      attributes.route = activeRoute() ?? 'unmatched';
    }
    // A mensagem e a pilha ficam no log local; o Sentry recebe a versão limpa.
    const err = entry.err;
    if (typeof err === 'object' && err !== null) {
      attributes['exception.type'] = String(
        Reflect.get(err, 'type') ?? 'Error',
      );
    }

    const [severityNumber, severityText] = SEVERITY[Number(entry.level)] ?? [
      SeverityNumber.INFO,
      'info',
    ];
    const { traceId, spanId } = entry;
    logs.getLogger(SERVICE_NAME).emit({
      timestamp: typeof entry.time === 'number' ? entry.time : undefined,
      severityNumber,
      severityText,
      body: scrub(String(entry.msg ?? '')),
      attributes,
      context:
        typeof traceId === 'string' && typeof spanId === 'string'
          ? trace.setSpanContext(ROOT_CONTEXT, {
              traceId,
              spanId,
              traceFlags: TraceFlags.SAMPLED,
            })
          : ROOT_CONTEXT,
    });
  } catch {
    // O log local segue mesmo se a cópia falhar.
  }
  return line;
}
