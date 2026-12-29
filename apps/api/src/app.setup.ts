import type { INestApplication } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import {
  createRequestLogger,
  type AppLogger,
} from './shared/logging/logger.js';

/** Configuração HTTP comum à execução e aos testes. */
export function setupApp(
  app: INestApplication,
  logger: AppLogger,
): INestApplication {
  app.useLogger(app.get(Logger));
  // Antes de qualquer outro middleware, para toda resposta ter id e log.
  app.use(createRequestLogger(logger));
  app.enableShutdownHooks();
  return app;
}
