import { Controller, Get, Post } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createTestApp,
  TEST_USER,
  type TestApp,
} from '../../../test/test-app.js';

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
