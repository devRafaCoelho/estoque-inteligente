import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { pino } from 'pino';
import { AppModule } from './app.module.js';
import { createApiServer } from './server.js';
import { ConfigError, type AppConfig } from './shared/config/config.js';
import { loadConfig } from './shared/config/load-config.js';
import { createLogger, type AppLogger } from './shared/logging/logger.js';
import { startTelemetry } from './shared/telemetry/telemetry.js';
import { createShutdown } from './startup/shutdown.js';

/** Encerra o processo quando a subida não pode continuar. */
export function fail(error: unknown, logger: AppLogger = pino()): never {
  if (error instanceof ConfigError) logger.fatal(error.message);
  else logger.fatal({ err: error }, 'Falha ao iniciar a API');
  process.exit(1);
}

export function prepare(): { config: AppConfig; logger: AppLogger } {
  try {
    const config = loadConfig();
    return { config, logger: createLogger(config) };
  } catch (error) {
    fail(error);
  }
}

export async function startApi(config: AppConfig, logger: AppLogger) {
  try {
    const telemetry = await startTelemetry(config, logger);
    const app = await NestFactory.create(AppModule.forRoot(config, logger), {
      bufferLogs: true,
    });
    const server = await createApiServer(app, logger);
    await server.listen(config.port, '0.0.0.0');

    const shutdown = createShutdown({
      ...server,
      logger,
      flush: () => telemetry.shutdown(),
    });
    for (const signal of ['SIGTERM', 'SIGINT'] as const) {
      process.on(signal, () => void shutdown(signal));
    }

    logger.info(`API ouvindo na porta ${config.port}`);
  } catch (error) {
    fail(error, logger);
  }
}
