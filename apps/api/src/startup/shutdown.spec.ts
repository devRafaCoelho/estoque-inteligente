import { once } from 'node:events';
import http, { type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vitest';
import { testConfig } from '../../test/test-config.js';
import { createLogger } from '../shared/logging/logger.js';
import { createShutdown } from './shutdown.js';

const logger = createLogger(testConfig(), { write: () => {} });

/** Servidor com uma requisição em andamento. */
async function busyServer() {
  const server = http.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  const agent = new http.Agent({ keepAlive: true });
  const arrived = once(server, 'request') as Promise<[unknown, ServerResponse]>;
  const response = new Promise<string>((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, agent }, (res) => {
        let body = '';
        res.on('data', (d: Buffer) => (body += d.toString()));
        res.on('end', () => resolve(body));
      })
      .on('error', reject);
  });
  const [, pending] = await arrived;
  return { server, pending, response, agent };
}

describe('graceful shutdown', () => {
  it('finishes in-flight requests before closing [CA-13]', async () => {
    const { server, pending, response, agent } = await busyServer();
    const closeApps = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdown({ http: server, closeApps, logger, exit });

    const done = shutdown('SIGTERM');
    await sleep(50);
    expect(server.listening).toBe(false);
    expect(closeApps).not.toHaveBeenCalled();

    pending.end('done');
    expect(await response).toBe('done');
    await done;
    await shutdown('SIGTERM');

    expect(closeApps).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
    agent.destroy();
  });

  it('forces stuck connections closed after the deadline [CA-13]', async () => {
    const { server, response, agent } = await busyServer();
    const closeApps = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdown({
      http: server,
      closeApps,
      logger,
      exit,
      timeoutMs: 50,
    });

    const dropped = expect(response).rejects.toThrow();
    await shutdown('SIGTERM');

    await dropped;
    expect(closeApps).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
    agent.destroy();
  });

  it('exits with an error when closing fails', async () => {
    const server = http.createServer().listen(0);
    await once(server, 'listening');
    const exit = vi.fn();

    await createShutdown({
      http: server,
      closeApps: () => Promise.reject(new Error('x')),
      logger,
      exit,
    })('SIGTERM');

    expect(exit).toHaveBeenCalledWith(1);
  });
});
