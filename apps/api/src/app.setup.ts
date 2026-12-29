import type { INestApplication } from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from './shared/config/config.js';
import {
  createRequestLogger,
  type AppLogger,
} from './shared/logging/logger.js';

import { REPLAYED_HEADER } from './shared/idempotency/idempotency.http.js';
import { REQUEST_ID_HEADER } from './shared/logging/request-id.js';
import { setupOpenApi } from './shared/openapi/openapi.js';

/** Configuração HTTP comum à execução e aos testes. */
export function setupApp(
  app: INestApplication,
  logger: AppLogger,
  { standalone = true }: { standalone?: boolean } = {},
): INestApplication {
  app.useLogger(app.get(Logger));
  // Antes de qualquer outro middleware, para toda resposta ter id e log.
  // No processo único, quem registra e desliga é o servidor da frente.
  if (standalone) app.use(createRequestLogger(logger));
  const { corsOrigins } = app.get<AppConfig>(APP_CONFIG);
  app.enableCors({
    // Requisições sem `Origin` passam; origem desconhecida fica sem liberação.
    origin: corsOrigins,
    exposedHeaders: [REQUEST_ID_HEADER, REPLAYED_HEADER],
  });
  setupOpenApi(app);
  if (standalone) app.enableShutdownHooks();
  return app;
}
