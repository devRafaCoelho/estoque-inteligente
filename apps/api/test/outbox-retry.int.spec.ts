import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EvaluateAlerts } from '../src/modules/notifications/application/use-cases/evaluate-alerts.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { MAX_ATTEMPTS } from '../src/shared/outbox/outbox-dispatcher.js';
import { METRICS } from '../src/shared/telemetry/metrics.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser } from './stock-flows.js';
import { startTestTelemetry, type TestTelemetry } from './telemetry.js';

const SECRET = 'jobs-secret-'.repeat(4);
const RETRY = '/internal/jobs/outbox-retry';
const items = [{ name: 'Leite', quantity: 2, unitPrice: 4.5 }];

describe('outbox operations', () => {
  let telemetry: TestTelemetry;
  let app: ContractApp;
  let prisma: PrismaService;

  const retry = (query = '') =>
    app.call('POST', RETRY + query, { token: SECRET });
  const failed = async () =>
    (await telemetry.points(METRICS.outboxFailed))[0]?.value;

  /** Evento em que só o consumidor de alertas falhou até desistir. */
  async function deadEvent() {
    const me = await stockUser(app);
    await me.intake(items);
    await app.sql('UPDATE outbox_events SET attempts = $1 WHERE user_id = $2', [
      MAX_ATTEMPTS - 1,
      me.userId,
    ]);
    const spy = vi
      .spyOn(app.get(EvaluateAlerts), 'execute')
      .mockRejectedValueOnce(new Error('down'));
    await app.deliver();
    spy.mockRestore();
    const event = await prisma.outboxEvent.findFirstOrThrow({
      where: { userId: me.userId },
    });
    expect(event.failedAt).not.toBeNull();
    return event;
  }

  beforeAll(async () => {
    telemetry = startTestTelemetry();
    app = await startContractApp([], { INTERNAL_JOBS_SECRET: SECRET });
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app.close();
    await telemetry.stop();
  });

  it('records the lag of a delivered event [CA-03]', async () => {
    const me = await stockUser(app);
    await me.intake(items);
    await app.sql(
      "UPDATE outbox_events SET occurred_at = now() - interval '30 seconds'",
    );
    await app.deliver();

    expect(await telemetry.points(METRICS.outboxLag)).toEqual([
      { attributes: { type: 'IntakeConfirmed' }, value: 1 },
    ]);
    const lag = (await telemetry.metrics()).find(
      (m) => m.descriptor.name === METRICS.outboxLag,
    );
    const value = Object(lag?.dataPoints[0]?.value);
    expect(value.sum).toBeGreaterThanOrEqual(30);
    expect(await failed()).toBe(0);
  });

  it('requeues failed events without repeating effects [CA-04]', async () => {
    const first = await deadEvent();
    const second = await deadEvent();
    expect(await failed()).toBe(2);
    const consumed = () =>
      prisma.processedEvent.findMany({ where: { eventId: first.id } });
    const before = await consumed();
    expect(before.length).toBeGreaterThan(0);

    expect(await (await retry(`?eventId=${first.id}`)).json()).toEqual({
      requeued: 1,
      events: 1,
    });
    expect(await failed()).toBe(1);
    const after = await consumed();
    expect(after).toEqual(expect.arrayContaining(before));
    expect(after).toHaveLength(before.length + 1);
    expect(
      await prisma.purchase.count({ where: { userId: first.userId } }),
    ).toBe(1);

    expect(await (await retry()).json()).toEqual({ requeued: 1, events: 1 });
    expect(await (await retry()).json()).toEqual({ requeued: 0, events: 0 });
    const done = await prisma.outboxEvent.findUniqueOrThrow({
      where: { id: second.id },
    });
    expect(done).toMatchObject({ failedAt: null, attempts: 1 });
    expect(done.processedAt).not.toBeNull();
  });

  it('requires a job credential and a valid id', async () => {
    await app.fail(app.call('POST', RETRY), 401);
    await app.fail(retry('?eventId=nope'), 422);
  });
});
