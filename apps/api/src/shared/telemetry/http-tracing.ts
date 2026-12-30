import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  context,
  ROOT_CONTEXT,
  SpanKind,
  trace,
  type Attributes,
} from '@opentelemetry/api';
import { pathOf } from '../logging/request-id.js';
import {
  control,
  telemetryEnabled,
  tracer,
  withRoute,
  type TraceIds,
} from './tracing.js';

const METHODS = new Set([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
]);

const requests = new WeakMap<IncomingMessage, TraceIds>();

export const requestTrace = (req: IncomingMessage) => requests.get(req);

/** Modelo da rota atendida; nunca o caminho real. */
export function routeTemplate(req: IncomingMessage): string {
  const route: unknown = Reflect.get(req, 'route');
  const path: unknown =
    typeof route === 'object' && route !== null
      ? Reflect.get(route, 'path')
      : undefined;
  return typeof path === 'string' && !path.includes('*') ? path : 'unmatched';
}

export interface FinishedRequest {
  attributes: Attributes;
  durationSeconds: number;
}

/** Abre um trace novo por requisição, ignorando o `traceparent` recebido. */
export function createHttpTracing(
  onFinish?: (request: FinishedRequest) => void,
) {
  return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    if (!telemetryEnabled() || /^\/health\/?$/i.test(pathOf(req.url))) {
      next();
      return;
    }
    const started = performance.now();
    const method = METHODS.has(req.method ?? '')
      ? String(req.method)
      : '_OTHER';
    const span = tracer().startSpan(
      method,
      { kind: SpanKind.SERVER, attributes: { 'http.request.method': method } },
      ROOT_CONTEXT,
    );
    const { traceId, spanId } = span.spanContext();
    requests.set(req, { traceId, spanId });

    // `close` vem depois de `finish`, quando o log da requisição já saiu.
    res.once('close', () => {
      const route = routeTemplate(req);
      const attributes: Attributes = {
        'http.request.method': method,
        'http.route': route,
      };
      span.updateName(`${method} ${route}`);
      const handle = control(span);
      if (res.writableFinished) {
        attributes['http.response.status_code'] = res.statusCode;
        if (res.statusCode >= 500) handle.fail(String(res.statusCode));
      } else {
        span.setAttribute('error.type', 'aborted');
      }
      span.setAttributes(attributes);
      onFinish?.({
        attributes,
        durationSeconds: (performance.now() - started) / 1000,
      });
      span.end();
    });

    const ctx = withRoute(trace.setSpan(ROOT_CONTEXT, span), () =>
      routeTemplate(req),
    );
    context.with(ctx, next);
  };
}
