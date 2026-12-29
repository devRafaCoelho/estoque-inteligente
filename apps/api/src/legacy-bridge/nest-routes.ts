import type { INestApplication } from '@nestjs/common';
import { OPENAPI_PATH } from '../shared/openapi/openapi.js';
import type { Route } from './dispatcher.js';

interface ExpressLayer {
  route?: { path: unknown; methods: Record<string, boolean> };
}

// O Nest registra os middlewares globais nesta rota curinga.
const MIDDLEWARE_PATH = '/{*splat}';

/** Rotas registradas numa aplicação Nest já inicializada. */
export function extractNestRoutes(app: INestApplication): Route[] {
  const instance = app.getHttpAdapter().getInstance() as {
    router?: { stack?: ExpressLayer[] };
  };
  const stack = instance.router?.stack;
  if (!stack) throw new Error('Não foi possível ler as rotas do Nest.');

  const routes: Route[] = [];
  for (const { route } of stack) {
    if (!route || route.path === MIDDLEWARE_PATH) continue;
    const paths: unknown[] = Array.isArray(route.path)
      ? route.path
      : [route.path];
    const methods = Object.keys(route.methods).map((m) =>
      m === '_all' ? '*' : m.toUpperCase(),
    );
    for (const path of paths) {
      if (typeof path !== 'string') {
        throw new Error('O despachante só aceita rotas com caminho em texto.');
      }
      routes.push({ methods, path });
    }
  }
  return routes;
}

/** Os arquivos estáticos do Swagger são servidos sem rota própria. */
export const isOpenApiAsset = (path: string) =>
  path.toLowerCase().startsWith(`/${OPENAPI_PATH}/`);
