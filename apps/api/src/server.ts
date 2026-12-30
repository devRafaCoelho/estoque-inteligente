import {
  createServer as createHttpServer,
  type IncomingMessage,
  type RequestListener,
  type Server,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { setupApp } from './app.setup.js';
import { chatQueriesBridge } from './legacy-bridge/chat-queries.js';
import {
  createDispatcher,
  createRouteSelector,
} from './legacy-bridge/dispatcher.js';
import {
  intakeDraftsBridge,
  stockOutDraftsBridge,
} from './legacy-bridge/intake-drafts.js';
import type { LegacyApp } from './legacy-bridge/legacy-app.js';
import {
  extractNestRoutes,
  isOpenApiAsset,
} from './legacy-bridge/nest-routes.js';
import {
  createRequestLogger,
  type AppLogger,
  type Upstream,
} from './shared/logging/logger.js';
import { pathOf } from './shared/logging/request-id.js';

export interface ApiServer {
  http: Server;
  listen(port: number, host?: string): Promise<number>;
  /** Fecha o Nest (com o Prisma) e o pool do legado. */
  closeApps(): Promise<void>;
}

/** Junta Nest e legado num único servidor HTTP. */
export async function createApiServer(
  app: INestApplication,
  legacy: LegacyApp,
  logger: AppLogger,
): Promise<ApiServer> {
  setupApp(app, logger, { standalone: false });
  await app.init();
  legacy.useIntakeDrafts?.(intakeDraftsBridge(app, logger));
  legacy.useStockOutDrafts?.(stockOutDraftsBridge(app, logger));
  legacy.useChatQueries?.(chatQueriesBridge(app, logger));

  const nest = app.getHttpAdapter().getInstance() as RequestListener;
  const select = createRouteSelector(extractNestRoutes(app));
  const upstreamOf = (req: IncomingMessage): Upstream => {
    const method = req.method ?? 'GET';
    if (isOpenApiAsset(pathOf(req.url))) return 'nest';
    const requested = req.headers['access-control-request-method'];
    return select(
      method,
      req.url,
      typeof requested === 'string' ? requested : undefined,
    );
  };

  const log = createRequestLogger(logger, upstreamOf);
  const dispatch = createDispatcher(upstreamOf, {
    nest,
    legacy: legacy.handle,
  });
  const http = createHttpServer((req, res) => {
    log(req, res);
    dispatch(req, res);
  });
  http.on('clientError', (error: NodeJS.ErrnoException, socket) => {
    if (error.code === 'ECONNRESET' || !socket.writable) return;
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  });

  return {
    http,
    listen: (port, host) =>
      new Promise((resolve, reject) => {
        http.once('error', reject);
        http.listen(port, host, () => {
          http.off('error', reject);
          resolve((http.address() as AddressInfo).port);
        });
      }),
    closeApps: async () => {
      // O Nest fecha antes: o outbox ainda pode usar o monitor legado.
      const results = [
        ...(await Promise.allSettled([app.close()])),
        ...(await Promise.allSettled([legacy.close()])),
      ];
      for (const result of results) {
        if (result.status === 'rejected') throw result.reason;
      }
    },
  };
}
