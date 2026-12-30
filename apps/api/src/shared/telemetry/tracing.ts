import {
  context,
  createContextKey,
  isSpanContextValid,
  metrics,
  ROOT_CONTEXT,
  SpanKind,
  SpanStatusCode,
  trace,
  TraceFlags,
  type Attributes,
  type Context,
  type Meter,
  type Span,
} from '@opentelemetry/api';

export const SERVICE_NAME = 'estoque-inteligente-api';

let enabled = false;
let generation = 0;

/** Só `telemetry.ts` liga e desliga. */
export function setTelemetryEnabled(value: boolean): void {
  enabled = value;
  generation += 1;
}

export const telemetryEnabled = () => enabled;
export const telemetryGeneration = () => generation;

export const tracer = () => trace.getTracer(SERVICE_NAME);

/** Meters não têm proxy: obtenha-os depois de ligar a telemetria. */
export const meter = (): Meter => metrics.getMeter(SERVICE_NAME);

export interface TraceIds {
  traceId: string;
  spanId: string;
}

export function activeTraceIds(): TraceIds | undefined {
  if (!enabled) return undefined;
  const span = trace.getActiveSpan()?.spanContext();
  return span && isSpanContextValid(span)
    ? { traceId: span.traceId, spanId: span.spanId }
    : undefined;
}

/** `traceparent` W3C do span ativo. */
export function currentTraceParent(): string | null {
  const ids = activeTraceIds();
  return ids ? `00-${ids.traceId}-${ids.spanId}-01` : null;
}

const TRACE_PARENT = /^00-([0-9a-f]{32})-([0-9a-f]{16})-0[01]$/;

function contextFrom(traceParent: string | null): Context {
  const [, traceId = '', spanId = ''] =
    TRACE_PARENT.exec(traceParent ?? '') ?? [];
  const parent = {
    traceId,
    spanId,
    traceFlags: TraceFlags.SAMPLED,
    isRemote: true,
  };
  return isSpanContextValid(parent)
    ? trace.setSpanContext(ROOT_CONTEXT, parent)
    : ROOT_CONTEXT;
}

/** Executa fora de qualquer trace. */
export function outsideTrace<T>(work: () => T): T {
  return enabled ? context.with(ROOT_CONTEXT, work) : work();
}

const ROUTE = createContextKey('estoque.route');

export const withRoute = (ctx: Context, route: () => string): Context =>
  ctx.setValue(ROUTE, route);

/** Modelo da rota em atendimento, se houver. */
export function activeRoute(): string | undefined {
  const route = context.active().getValue(ROUTE);
  return typeof route === 'function' ? String(route()) : undefined;
}

export type SpanType = 'internal' | 'client' | 'consumer';

const KINDS = {
  internal: SpanKind.INTERNAL,
  client: SpanKind.CLIENT,
  consumer: SpanKind.CONSUMER,
};

export interface SpanControl {
  set(attributes: Attributes): void;
  /** Marca falha com um código, nunca com a mensagem do erro. */
  fail(code: string): void;
}

const NOOP: SpanControl = { set: () => {}, fail: () => {} };

export function control(span: Span): SpanControl {
  return {
    set: (attributes) => void span.setAttributes(attributes),
    fail: (code) => {
      span.setAttribute('error.type', code);
      span.setStatus({ code: SpanStatusCode.ERROR });
    },
  };
}

export interface TraceOptions {
  type?: SpanType;
  attributes?: Attributes;
  /** Código da falha; o padrão é o nome da classe do erro. */
  failure?: (error: unknown) => string;
  /** Continua um trace guardado; `null` começa um novo. */
  parent?: string | null;
}

async function run<T>(
  span: Span,
  parent: Context,
  options: TraceOptions,
  work: (span: SpanControl) => Promise<T>,
): Promise<T> {
  const handle = control(span);
  try {
    return await context.with(trace.setSpan(parent, span), () => work(handle));
  } catch (error) {
    handle.fail(
      options.failure?.(error) ??
        (error instanceof Error ? error.name : 'unknown'),
    );
    throw error;
  } finally {
    span.end();
  }
}

/**
 * Mede `work` num span. Sem `parent`, só cria spans filhos, para que
 * tarefas de fundo não gerem traces soltos.
 */
export function traced<T>(
  name: string,
  options: TraceOptions,
  work: (span: SpanControl) => Promise<T>,
): Promise<T> {
  if (!enabled) return work(NOOP);
  const root = options.parent !== undefined;
  if (!root && !activeTraceIds()) return work(NOOP);
  const parent = root ? contextFrom(options.parent ?? null) : context.active();
  const span = tracer().startSpan(
    name,
    {
      kind: KINDS[options.type ?? 'internal'],
      attributes: options.attributes,
    },
    parent,
  );
  return run(span, parent, options, work);
}
