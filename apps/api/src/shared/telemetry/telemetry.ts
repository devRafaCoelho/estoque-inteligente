import type { AppConfig } from '../config/config.js';
import type { EventLogger } from '../logging/logger.js';

export interface Telemetry {
  shutdown(): Promise<void>;
}

const OFF: Telemetry = { shutdown: async () => {} };
const WARN_EVERY_MS = 5 * 60 * 1000;

/** Liga a exportação OTLP quando configurada. Falhas não impedem a subida. */
export async function startTelemetry(
  config: Pick<AppConfig, 'env' | 'telemetry'>,
  logger: EventLogger,
  load = () => import('./otel-sdk.js'),
): Promise<Telemetry> {
  const { otlpEndpoint, otlpHeaders } = config.telemetry;
  if (!otlpEndpoint) return OFF;

  let warnedAt = 0;
  const onError = (error: unknown) => {
    if (Date.now() - warnedAt < WARN_EVERY_MS) return;
    warnedAt = Date.now();
    logger.warn(
      {
        event: 'telemetry.export_failed',
        reason: error instanceof Error ? error.name : 'unknown',
      },
      'telemetry.export_failed',
    );
  };
  try {
    const sdk = await load();
    return sdk.startSdk(sdk.otlpExporters(otlpEndpoint, otlpHeaders), {
      environment: config.env,
      onError,
    });
  } catch (error) {
    onError(error);
    return OFF;
  }
}
