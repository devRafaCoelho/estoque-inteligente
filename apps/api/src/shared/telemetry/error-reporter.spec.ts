import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  ProbeController,
  ProbeDomainError,
} from '../../../test/probe.controller.js';
import { startTestTelemetry } from '../../../test/telemetry.js';
import { createTestApp } from '../../../test/test-app.js';
import { Prisma } from '../../generated/prisma/client.js';
import { DomainErrorRegistry } from '../errors/domain-error.registry.js';
import { ErrorReporter, parseStack } from './error-reporter.js';

const DSN = 'https://publickey@o1.ingest.sentry.test/42';
const ctx = { route: '/x', method: 'GET' };

function recorder() {
  const calls: { url: string; init: RequestInit; lines: string[] }[] = [];
  const fetcher: typeof fetch = async (url, init = {}) => {
    calls.push({
      url: String(url),
      init,
      lines: String(init.body).split('\n'),
    });
    return new Response('{}');
  };
  return { calls, fetcher };
}

@Controller('report')
class ReportController {
  @Get('leak')
  leak() {
    throw new Error(
      'Falha para ana@example.com em https://x.test/a?k=1\nat fake (/tmp/f:1:2)',
    );
  }

  @Get('down')
  down() {
    throw new ServiceUnavailableException();
  }
}

describe('ErrorReporter', () => {
  it('sends unexpected errors with the trace id and no personal data [CA-05]', async () => {
    const telemetry = startTestTelemetry();
    const { calls, fetcher } = recorder();
    const app = await createTestApp({
      controllers: [ProbeController, ReportController],
      env: { SENTRY_DSN: DSN },
    });
    try {
      const real = app.app.get(ErrorReporter);
      const fake = new ErrorReporter(DSN, 'test', fetcher);
      vi.spyOn(real, 'report').mockImplementation((e, c) => fake.report(e, c));
      app.app
        .get(DomainErrorRegistry)
        .register(ProbeDomainError, () => ({ status: 503 }));

      const get = (path: string) =>
        fetch(`${app.url}${path}?email=ana@example.com`, { headers: app.auth });
      for (const path of ['/probe/conflict', '/probe/domain', '/report/down']) {
        expect((await get(path)).status).toBeGreaterThanOrEqual(400);
      }
      expect(calls).toHaveLength(0);

      const res = await get('/report/leak');
      expect(res.status).toBe(500);
      await fake.flush();
      const id = res.headers.get('x-request-id');
      const [call] = calls;
      expect(call?.url).toBe('https://o1.ingest.sentry.test/api/42/envelope/');
      expect(new Headers(call?.init.headers).get('x-sentry-auth')).toContain(
        'sentry_key=publickey',
      );
      const event = JSON.parse(call?.lines[2] ?? '{}');
      expect(event).toMatchObject({
        transaction: 'GET /report/leak',
        tags: { trace_id: id, request_id: id },
        contexts: { trace: { trace_id: id } },
        exception: {
          values: [
            {
              type: 'Error',
              value: 'Falha para [email] em [url]\nat fake (/tmp/f:1:2)',
            },
          ],
        },
      });
      const body = String(call?.init.body);
      expect(body).not.toContain('ana@example.com');
      expect(body).not.toContain(app.auth.Authorization);
      expect(
        event.exception.values[0].stacktrace.frames.length,
      ).toBeGreaterThan(0);
      expect(
        JSON.stringify(event.exception.values[0].stacktrace),
      ).not.toContain('fake');
    } finally {
      await app.close();
      await telemetry.stop();
    }
  });

  it('omits database messages and limits bursts', async () => {
    const { calls, fetcher } = recorder();
    const reporter = new ErrorReporter(DSN, 'test', fetcher);
    const error = new Prisma.PrismaClientKnownRequestError('valor secreto', {
      code: 'P2010',
      clientVersion: '7',
    });
    for (let i = 0; i < 30; i++) reporter.report(error, ctx);
    await reporter.flush();
    expect(calls).toHaveLength(20);
    expect(calls[0]?.lines[2]).toContain('PrismaClientKnownRequestError');
    expect(calls[0]?.lines[2]).not.toContain('secreto');
  });

  it('stays silent when off or unreachable', async () => {
    const fetcher = vi.fn(() => Promise.reject(new Error('down')));
    new ErrorReporter(null, 'test', fetcher).report(new Error('x'), ctx);
    expect(fetcher).not.toHaveBeenCalled();
    const reporter = new ErrorReporter(DSN, 'test', fetcher);
    reporter.report('texto', ctx);
    await reporter.flush();
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('parses stack frames oldest first', () => {
    expect(
      parseStack(
        'Error: x\n    at run (file:///app/dist/a.js:3:4)\n    at /app/node_modules/b.js:1:2',
      ),
    ).toEqual([
      { filename: '/node_modules/b.js', lineno: 1, colno: 2, in_app: false },
      {
        function: 'run',
        filename: '/dist/a.js',
        lineno: 3,
        colno: 4,
        in_app: true,
      },
    ]);
  });
});
