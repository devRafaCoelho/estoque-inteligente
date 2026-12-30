import { Controller, Get, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PinoLogger } from 'nestjs-pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTestApp,
  TEST_USER,
  testLogger,
  testLogs,
  type TestApp,
} from '../../../test/test-app.js';
import { testConfig } from '../../../test/test-config.js';
import { AppModule } from '../../app.module.js';
import { createApiServer, type ApiServer } from '../../server.js';

@Controller('probe')
class ProbeController {
  constructor(private readonly logger: PinoLogger) {}

  @Get()
  read() {
    this.logger.info('inside handler');
    return { ok: true };
  }

  @Post()
  write() {
    this.logger.info('inside handler');
    return { ok: true };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('request logging', () => {
  let t: TestApp;
  const requestLogs = () => t.logs().filter((log) => 'method' in log);

  beforeAll(async () => {
    t = await createTestApp({ controllers: [ProbeController] });
  });
  afterAll(() => t.close());

  it('generates a UUID shared by the response and the logs [CA-12]', async () => {
    t.rawLogs.length = 0;

    const res = await fetch(`${t.url}/probe`, { headers: t.auth });

    const id = res.headers.get('x-request-id');
    expect(id).toMatch(UUID);
    expect(requestLogs()).toHaveLength(1);
    expect(requestLogs()[0]).toMatchObject({
      requestId: id,
      method: 'GET',
      route: '/probe',
      status: 200,
      durationMs: expect.any(Number),
      userId: TEST_USER.id,
    });
    expect(t.logs().find((log) => log.msg === 'inside handler')).toMatchObject({
      requestId: id,
    });
  });

  it('reuses a safe incoming id [CA-12]', async () => {
    const res = await fetch(`${t.url}/probe`, {
      headers: { ...t.auth, 'X-Request-Id': 'abc-123' },
    });

    expect(res.headers.get('x-request-id')).toBe('abc-123');
  });

  it.each(['bad id!', 'a'.repeat(129)])(
    'replaces the unsafe id %s [CA-12]',
    async (received) => {
      const res = await fetch(`${t.url}/probe`, {
        headers: { ...t.auth, 'X-Request-Id': received },
      });

      expect(res.headers.get('x-request-id')).toMatch(UUID);
    },
  );

  it('keeps token, body and query string out of the logs [CA-12]', async () => {
    t.rawLogs.length = 0;

    await fetch(`${t.url}/probe?q=query-secret`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer token-secret',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ note: 'body-secret' }),
    });

    expect(requestLogs()).toHaveLength(1);
    expect(t.rawLogs.join('')).not.toMatch(/(query|token|body)-secret/);
  });
});

describe('log redaction', () => {
  it.each(['idToken', 'newPassword', 'currentPassword', 'passwordHash'])(
    'removes %s at the top level and one level below [CA-19]',
    (key) => {
      testLogs.length = 0;

      testLogger.info(
        { [key]: 'hidden-value', body: { [key]: 'hidden-value' } },
        'probe',
      );

      expect(testLogs).toHaveLength(1);
      expect(testLogs[0]).not.toContain('hidden-value');
    },
  );
});

describe('request logging in the single process', () => {
  let server: ApiServer;
  let url: string;
  const requestLogs = () =>
    testLogs
      .map((line) => JSON.parse(line) as Record<string, unknown>)
      .filter((log) => 'method' in log);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot(testConfig(), testLogger)],
      controllers: [ProbeController],
    }).compile();
    server = await createApiServer(
      moduleRef.createNestApplication(),
      {
        handle: (req, res) => {
          Object.assign(req, { user: { id: 'legacy-user' } });
          res.end('legacy');
        },
        warmUp: async () => {},
        close: async () => {},
      },
      testLogger,
    );
    url = `http://127.0.0.1:${await server.listen(0, '127.0.0.1')}`;
  });
  afterAll(async () => {
    server.http.closeAllConnections();
    await new Promise((r) => server.http.close(r));
    await server.closeApps();
  });

  it.each([
    '/api/shopping-lists/shares/public/link-secret',
    '/api/shopping-lists/shares/public/link-secret/items/7',
    '/API/Shopping-Lists/Shares/Public/link-secret',
  ])('logs legacy request %s without the link token [CA-07]', async (path) => {
    testLogs.length = 0;

    // Método sem rota no Nest, para cair no legado.
    const res = await fetch(`${url}${path}`, { method: 'PUT' });

    expect(requestLogs()).toHaveLength(1);
    expect(requestLogs()[0]).toMatchObject({
      requestId: res.headers.get('x-request-id'),
      route: path.replace('link-secret', ':token'),
      upstream: 'legacy',
      userId: 'legacy-user',
    });
    expect(testLogs.join('')).not.toContain('link-secret');
  });

  it('hides the link token in Nest logs and errors [CA-07]', async () => {
    testLogs.length = 0;

    const res = await fetch(`${url}/api/shopping-lists/shares/public/s3cr3t`);

    expect(res.status).toBe(404);
    expect(requestLogs()[0]).toMatchObject({
      route: '/api/shopping-lists/shares/public/:token',
      upstream: 'nest',
    });
    expect(testLogs.join('')).not.toContain('s3cr3t');
    expect(await res.text()).not.toContain('s3cr3t');
  });

  it('logs a Nest request once with its upstream [CA-07]', async () => {
    testLogs.length = 0;

    const res = await fetch(`${url}/probe`);

    expect(requestLogs()).toHaveLength(1);
    expect(requestLogs()[0]).toMatchObject({
      requestId: res.headers.get('x-request-id'),
      upstream: 'nest',
    });
  });
});
