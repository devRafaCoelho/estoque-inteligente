import type { Counter, Histogram } from '@opentelemetry/api';
import type { FinishedRequest } from './http-tracing.js';
import { meter, telemetryEnabled, telemetryGeneration } from './tracing.js';

/** Nomes emitidos; `tools/observability.test.mjs` confere o Grafana com eles. */
export const METRICS = {
  httpDuration: 'http.server.request.duration',
  intakesDrafted: 'estoque.intakes.drafted',
  intakesConfirmed: 'estoque.intakes.confirmed',
  receiptsParsed: 'estoque.receipts.parsed',
  nfCollections: 'estoque.nf.collections',
  outboxLag: 'estoque.outbox.lag',
  outboxDeliveries: 'estoque.outbox.deliveries',
  outboxFailed: 'estoque.outbox.failed',
} as const;

type CounterName = Exclude<
  keyof typeof METRICS,
  'httpDuration' | 'outboxLag' | 'outboxFailed'
>;
type Labels = Record<string, string>;

// Instrumentos criados antes do SDK não funcionam; o cache vale por geração.
let cache = new Map<string, Counter | Histogram>();
let generation = -1;

function cached<T extends Counter | Histogram>(key: string, make: () => T): T {
  const current = telemetryGeneration();
  if (generation !== current) {
    cache = new Map();
    generation = current;
  }
  let instrument = cache.get(key) as T | undefined;
  if (!instrument) {
    instrument = make();
    cache.set(key, instrument);
  }
  return instrument;
}

/** Soma a um contador. Zero cria a série, para o primeiro evento aparecer. */
export function count(name: CounterName, labels: Labels, value = 1): void {
  if (!telemetryEnabled()) return;
  cached(name, () => meter().createCounter(METRICS[name])).add(value, labels);
}

function seconds(name: 'httpDuration' | 'outboxLag', buckets: number[]) {
  return cached(name, () =>
    meter().createHistogram(METRICS[name], {
      unit: 's',
      advice: { explicitBucketBoundaries: buckets },
    }),
  );
}

// 0,5 s é o limite do SLO das confirmações.
const HTTP_BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30];
const LAG_BUCKETS = [0.1, 0.5, 1, 5, 15, 60, 300, 900, 3600];

export function recordHttp({ attributes, durationSeconds }: FinishedRequest) {
  if (!telemetryEnabled()) return;
  seconds('httpDuration', HTTP_BUCKETS).record(durationSeconds, attributes);
}

export function recordOutboxLag(type: string, lagSeconds: number): void {
  if (!telemetryEnabled()) return;
  seconds('outboxLag', LAG_BUCKETS).record(Math.max(0, lagSeconds), { type });
}

/** Publica um valor mantido em memória; devolve como parar. */
export function observeOutboxFailed(read: () => number): () => void {
  if (!telemetryEnabled()) return () => {};
  const gauge = meter().createObservableGauge(METRICS.outboxFailed);
  const callback = (result: { observe(value: number): void }) =>
    result.observe(read());
  gauge.addCallback(callback);
  return () => gauge.removeCallback(callback);
}
