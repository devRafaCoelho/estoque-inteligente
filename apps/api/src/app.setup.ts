import type { INestApplication } from '@nestjs/common';

/** Configuração HTTP comum à execução e aos testes. */
export function setupApp(app: INestApplication): INestApplication {
  app.enableShutdownHooks();
  return app;
}
