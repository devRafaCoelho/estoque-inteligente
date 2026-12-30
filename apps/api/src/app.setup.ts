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
import { recordHttp } from './shared/telemetry/metrics.js';
import { createHttpTracing } from './shared/telemetry/http-tracing.js';

// Origens do app Capacitor (ADR-0035). A sessão vai no cabeçalho, sem cookies.
const NATIVE_ORIGINS = ['https://localhost', 'capacitor://localhost'];

/** Configuração HTTP comum à execução e aos testes. */
export function setupApp(
  app: INestApplication,
  logger: AppLogger,
): INestApplication {
  app.useLogger(app.get(Logger));
  // Antes de qualquer outro middleware, para toda resposta ter id e log.
  app.use(createHttpTracing(recordHttp));
  app.use(createRequestLogger(logger));
  const { corsOrigins } = app.get<AppConfig>(APP_CONFIG);
  app.enableCors({
    // Requisições sem `Origin` passam; origem desconhecida fica sem liberação.
    origin: [...new Set([...corsOrigins, ...NATIVE_ORIGINS])],
    exposedHeaders: [REQUEST_ID_HEADER, REPLAYED_HEADER],
  });
  setupOpenApi(app);
  // O desligamento fica com `startup/shutdown.ts`.
  return app;
}
