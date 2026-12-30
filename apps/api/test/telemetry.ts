import { InMemoryLogRecordExporter } from '@opentelemetry/sdk-logs';
import {
  AggregationTemporality,
  InMemoryMetricExporter,
} from '@opentelemetry/sdk-metrics';
import { InMemorySpanExporter } from '@opentelemetry/sdk-trace';
import { startSdk } from '../src/shared/telemetry/otel-sdk.js';

/** Telemetria em memória. Ligue antes de subir a aplicação. */
export function startTestTelemetry() {
  const spans = new InMemorySpanExporter();
  const logs = new InMemoryLogRecordExporter();
  const metrics = new InMemoryMetricExporter(AggregationTemporality.CUMULATIVE);
  const sdk = startSdk(
    { spans, logs, metrics },
    { environment: 'test', immediate: true },
  );
  return {
    spans: () => spans.getFinishedSpans(),
    trace: (traceId: string | null) =>
      spans
        .getFinishedSpans()
        .filter((s) => s.spanContext().traceId === traceId),
    logs: () => logs.getFinishedLogRecords(),
    async metrics() {
      metrics.reset();
      await sdk.flush();
      return metrics
        .getMetrics()
        .flatMap((m) => m.scopeMetrics)
        .flatMap((s) => s.metrics);
    },
    /** Pontos de uma métrica; em histogramas, o valor é a contagem. */
    async points(name: string) {
      const metric = (await this.metrics()).find(
        (m) => m.descriptor.name === name,
      );
      const points: { attributes: object; value: unknown }[] =
        metric?.dataPoints ?? [];
      return points.map(({ attributes, value }) => ({
        attributes: attributes as Record<string, unknown>,
        value:
          typeof value === 'number'
            ? value
            : Number(Reflect.get(Object(value), 'count')),
      }));
    },
    /** Tudo o que os spans carregariam para fora. */
    dump: () =>
      JSON.stringify(
        spans.getFinishedSpans().map((s) => ({
          name: s.name,
          attributes: s.attributes,
          events: s.events,
          status: s.status,
        })),
      ),
    reset() {
      spans.reset();
      logs.reset();
    },
    stop: () => sdk.shutdown(),
  };
}

export type TestTelemetry = ReturnType<typeof startTestTelemetry>;
