import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  startTestTelemetry,
  type TestTelemetry,
} from '../../../test/telemetry.js';
import { createTestApp, legacyToken } from '../../../test/test-app.js';
import { testConfig } from '../../../test/test-config.js';
import { ProbeController } from '../../../test/probe.controller.js';
import { ConfigError } from '../config/config.js';
import { createLogger } from '../logging/logger.js';
import { describeSql } from './db-tracing.js';
import { startTelemetry } from './telemetry.js';
import {
  activeTraceIds,
  currentTraceParent,
  meter,
  telemetryEnabled,
  traced,
} from './tracing.js';

const logger = { info: vi.fn(), warn: vi.fn() };
let telemetry: TestTelemetry | undefined;
afterEach(async () => {
  await telemetry?.stop();
  telemetry = undefined;
});

describe('telemetry', () => {
  it('does not load the SDK without configuration [CA-01]', async () => {
    const load = vi.fn();
    const off = await startTelemetry(testConfig(), logger, load);
    expect(load).not.toHaveBeenCalled();
    expect(telemetryEnabled()).toBe(false);
    expect(
      await traced('x', { parent: null }, async () => currentTraceParent()),
    ).toBeNull();
    await off.shutdown();
  });

  it('exports all signals over OTLP and flushes on shutdown [CA-01]', async () => {
    const received: string[] = [];
    const server = createServer((req, res) => {
      received.push(`${req.url} ${req.headers.authorization}`);
      req.resume();
      req.on('end', () => res.end());
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const { port } = server.address() as AddressInfo;
    const config = testConfig({
      OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${port}/otlp/`,
      OTEL_EXPORTER_OTLP_HEADERS: 'Authorization=Basic%20abc==',
    });
    const on = await startTelemetry(config, logger);
    expect(telemetryEnabled()).toBe(true);

    const log = createLogger(config, { write: () => {} });
    await traced('work', { parent: null }, async () => log.info('hello'));
    meter().createCounter('test.count').add(1);
    await on.shutdown();
    server.closeAllConnections();
    server.close();

    expect(telemetryEnabled()).toBe(false);
    expect(received.sort()).toEqual([
      '/otlp/v1/logs Basic abc==',
      '/otlp/v1/metrics Basic abc==',
      '/otlp/v1/traces Basic abc==',
    ]);
  });

  it('keeps running when the SDK fails to load', async () => {
    const config = testConfig({ OTEL_EXPORTER_OTLP_ENDPOINT: 'http://x' });
    const off = await startTelemetry(config, logger, () =>
      Promise.reject(new Error('boom')),
    );
    await off.shutdown();
    expect(logger.warn).toHaveBeenCalledOnce();
  });

  it('rejects invalid settings', () => {
    const invalid: Record<string, string>[] = [
      { OTEL_EXPORTER_OTLP_ENDPOINT: 'ftp://x' },
      { OTEL_EXPORTER_OTLP_HEADERS: 'broken' },
      { SENTRY_DSN: 'https://sentry.test/1' },
    ];
    for (const env of invalid) {
      expect(() => testConfig(env)).toThrow(ConfigError);
    }
  });

  it('links children, records only failure codes and skips orphans', async () => {
    telemetry = startTestTelemetry();
    await traced('orphan', {}, async () => {});
    await traced('root', { parent: null }, () =>
      traced('child', {}, async () => {
        throw new TypeError('secret');
      }).catch(() => {}),
    );
    const [child, root] = telemetry.spans();
    expect(child?.parentSpanContext?.spanId).toBe(root?.spanContext().spanId);
    expect(child?.attributes['error.type']).toBe('TypeError');
    expect(telemetry.spans()).toHaveLength(2);
    expect(telemetry.dump()).not.toContain('secret');
    expect(activeTraceIds()).toBeUndefined();
  });

  it('traces requests by route template and correlates logs [CA-03]', async () => {
    telemetry = startTestTelemetry();
    const app = await createTestApp({ controllers: [ProbeController] });
    try {
      const foreign = 'a'.repeat(32);
      await fetch(`${app.url}/health`);
      const res = await fetch(`${app.url}/probe/crash?token=hidden`, {
        headers: {
          Authorization: `Bearer ${legacyToken()}`,
          traceparent: `00-${foreign}-${'b'.repeat(16)}-01`,
        },
      });
      await fetch(`${app.url}/hidden-path`);
      const id = res.headers.get('x-request-id');
      expect(id).toMatch(/^[0-9a-f]{32}$/);
      expect(id).not.toBe(foreign);

      await vi.waitFor(() => expect(telemetry?.spans()).toHaveLength(2));
      expect(telemetry.spans().map((s) => s.name)).toEqual([
        'GET /probe/crash',
        'GET unmatched',
      ]);
      expect(telemetry.dump()).not.toContain('hidden');
      const correlated = app.logs().filter((l) => l.requestId === id);
      expect(correlated).toHaveLength(2);
      for (const l of correlated) expect(l.traceId).toBe(id);
      const exported = telemetry
        .logs()
        .find((l) => l.attributes.requestId === id && l.attributes.route);
      expect(exported?.spanContext?.traceId).toBe(id);
      expect(exported?.attributes.route).toBe('/probe/crash');
    } finally {
      await app.close();
    }
  });

  it('describes SQL without values', () => {
    expect(
      describeSql(
        'SELECT "public"."users"."id" FROM "public"."users" WHERE 1=1',
      ),
    ).toEqual({ operation: 'SELECT', table: 'users' });
    expect(
      describeSql('INSERT INTO "public"."products" ("id") VALUES ($1)'),
    ).toEqual({ operation: 'INSERT', table: 'products' });
    expect(describeSql('\n UPDATE outbox_events SET a = 1')).toEqual({
      operation: 'UPDATE',
      table: 'outbox_events',
    });
    expect(
      describeSql('SELECT EXTRACT(EPOCH FROM now()) FROM outbox_events'),
    ).toEqual({ operation: 'SELECT', table: 'outbox_events' });
    expect(
      describeSql('SELECT * FROM unnest($1) u JOIN products p ON true'),
    ).toEqual({ operation: 'SELECT' });
    expect(
      describeSql('SELECT (SELECT 1 FROM items) AS i FROM intakes'),
    ).toEqual({ operation: 'SELECT', table: 'intakes' });
    expect(describeSql('BEGIN')).toEqual({ operation: 'BEGIN' });
    expect(describeSql('-- x')).toEqual({ operation: 'OTHER' });
  });
});
