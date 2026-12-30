// Carregado só com a telemetria ligada (ADR-0033).
import { context, logs, metrics, trace } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { setGlobalErrorHandler } from '@opentelemetry/core';
import { OTLPLogExporter } from '@opentelemetry/exporter-logs-otlp-proto';
import { OTLPMetricExporter } from '@opentelemetry/exporter-metrics-otlp-proto';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-proto';
import { resourceFromAttributes } from '@opentelemetry/resources';
import {
  BatchLogRecordProcessor,
  LoggerProvider,
  SimpleLogRecordProcessor,
  type LogRecordExporter,
} from '@opentelemetry/sdk-logs';
import {
  MeterProvider,
  PeriodicExportingMetricReader,
  type PushMetricExporter,
} from '@opentelemetry/sdk-metrics';
import {
  BatchSpanProcessor,
  SimpleSpanProcessor,
  TracerProvider,
  type SpanExporter,
} from '@opentelemetry/sdk-trace';
import { SERVICE_NAME, setTelemetryEnabled } from './tracing.js';

export interface Exporters {
  spans: SpanExporter;
  logs: LogRecordExporter;
  metrics: PushMetricExporter;
}

export interface Sdk {
  flush(): Promise<void>;
  shutdown(): Promise<void>;
}

export function otlpExporters(
  endpoint: string,
  headers: Record<string, string>,
): Exporters {
  const to = (signal: string) => ({
    url: `${endpoint}/v1/${signal}`,
    headers,
    timeoutMillis: 5_000,
  });
  return {
    spans: new OTLPTraceExporter(to('traces')),
    logs: new OTLPLogExporter(to('logs')),
    metrics: new OTLPMetricExporter(to('metrics')),
  };
}

export function startSdk(
  exporters: Exporters,
  options: {
    environment: string;
    /** Envia cada registro na hora; usado nos testes. */
    immediate?: boolean;
    onError?: (error: unknown) => void;
  },
): Sdk {
  const resource = resourceFromAttributes({
    'service.name': SERVICE_NAME,
    'deployment.environment.name': options.environment,
  });
  setGlobalErrorHandler((error) => options.onError?.(error));

  const traces = new TracerProvider({
    resource,
    spanProcessors: [
      options.immediate
        ? new SimpleSpanProcessor({ exporter: exporters.spans })
        : new BatchSpanProcessor({ exporter: exporters.spans }),
    ],
  });
  const records = new LoggerProvider({
    resource,
    processors: [
      options.immediate
        ? new SimpleLogRecordProcessor({ exporter: exporters.logs })
        : new BatchLogRecordProcessor({ exporter: exporters.logs }),
    ],
  });
  const meters = new MeterProvider({
    resource,
    readers: [
      new PeriodicExportingMetricReader({
        exporter: exporters.metrics,
        exportIntervalMillis:
          options.environment === 'development' ? 10_000 : 60_000,
      }),
    ],
  });

  context.setGlobalContextManager(
    new AsyncLocalStorageContextManager().enable(),
  );
  trace.setGlobalTracerProvider(traces);
  logs.setGlobalLoggerProvider(records);
  metrics.setGlobalMeterProvider(meters);
  setTelemetryEnabled(true);

  const providers = [traces, records, meters];
  return {
    async flush() {
      await Promise.allSettled(providers.map((p) => p.forceFlush()));
    },
    async shutdown() {
      setTelemetryEnabled(false);
      await Promise.allSettled(providers.map((p) => p.shutdown()));
      trace.disable();
      logs.disable();
      metrics.disable();
      context.disable();
    },
  };
}
