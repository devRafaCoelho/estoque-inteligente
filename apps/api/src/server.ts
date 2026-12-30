import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { setupApp } from './app.setup.js';
import type { AppLogger } from './shared/logging/logger.js';

export interface ApiServer {
  http: Server;
  listen(port: number, host?: string): Promise<number>;
  /** Fecha o Nest, com o outbox e o Prisma. */
  closeApps(): Promise<void>;
}

/** Expõe o servidor HTTP do Nest para o desligamento gracioso. */
export async function createApiServer(
  app: INestApplication,
  logger: AppLogger,
): Promise<ApiServer> {
  setupApp(app, logger);
  await app.init();
  const http = app.getHttpServer() as Server;
  http.on('clientError', (error: NodeJS.ErrnoException, socket) => {
    if (error.code === 'ECONNRESET' || !socket.writable) return;
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  });

  return {
    http,
    listen: async (port, host = '0.0.0.0') => {
      await app.listen(port, host);
      return (http.address() as AddressInfo).port;
    },
    closeApps: () => app.close(),
  };
}
