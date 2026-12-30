import { IntakeConfirmResponseSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EvaluateAlerts } from '../src/modules/notifications/application/use-cases/evaluate-alerts.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { OutboxWorker } from '../src/shared/outbox/outbox-worker.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser } from './stock-flows.js';

describe('outbox in the single process', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  const events = (userId: string) =>
    prisma.outboxEvent.findMany({
      where: { userId },
      orderBy: { occurredAt: 'asc' },
    });
  const items = [{ name: 'Leite', quantity: 2, unitPrice: 4.5 }];

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('publishes once and delivers the announced purchase [CA-01] [CA-03] [CA-04]', async () => {
    const me = await stockUser(app);
    const id = await me.intakeDraft(items);
    await app.fail(
      me.confirmIntake(
        id,
        items.map((i) => ({ ...i, excluded: true })),
      ),
      400,
    );
    expect(await events(me.userId)).toHaveLength(0);

    const done = await app.ok(
      me.confirmIntake(id, items, {}, 'k'),
      IntakeConfirmResponseSchema,
    );
    await app.ok(
      me.confirmIntake(id, items, {}, 'k'),
      IntakeConfirmResponseSchema,
    );
    expect(await events(me.userId)).toMatchObject([
      { type: 'IntakeConfirmed', processedAt: null },
    ]);
    expect(done.purchase?.totalAmount).toBe(9);
    const where = { userId: me.userId };
    expect(await prisma.purchase.count({ where })).toBe(0);

    await app.deliver();
    const purchase = await prisma.purchase.findFirstOrThrow({ where });
    expect({
      id: purchase.id,
      totalAmount: purchase.totalAmount.toNumber(),
      storeName: purchase.storeName,
      purchasedAt: purchase.purchasedAt.toISOString(),
    }).toEqual(done.purchase);
  });

  it('publishes stock-outs and reads old shortcut events [CA-01] [CA-02]', async () => {
    const me = await stockUser(app);
    const id = await me.product('Arroz', 5);
    const { stockOut } = await me.stockOut(id, 1);
    const [event] = await events(me.userId);
    expect(event?.payload).toMatchObject({
      type: 'StockOutConfirmed',
      stockOutId: stockOut.id,
      items: [{ productId: id, quantity: 1 }],
    });
    await app.sql(
      `UPDATE outbox_events
       SET payload = jsonb_set(payload, '{stockOutId}', 'null')
       WHERE user_id = $1`,
      [me.userId],
    );
    await app.deliver();
    expect((await events(me.userId))[0]?.processedAt).not.toBeNull();
  });

  it('raises alerts after delivery [CA-05]', async () => {
    const me = await stockUser(app);
    const productId = await me.product('Arroz', 2);
    const spy = vi
      .spyOn(app.get(EvaluateAlerts), 'execute')
      .mockRejectedValueOnce(new Error('down'));
    await me.stockOut(productId, 2);
    await app.deliver();
    spy.mockRestore();
    expect(await prisma.notification.count({ where: { productId } })).toBe(0);
    expect(await events(me.userId)).toMatchObject([
      { processedAt: null, lastError: 'notifications.refresh-alerts: Error' },
    ]);

    await app.sql('UPDATE outbox_events SET available_at = now()');
    await app.deliver();
    expect(await prisma.notification.count({ where: { productId } })).toBe(1);
  });

  it('keeps pending events of a deleted account [CA-11]', async () => {
    const me = await stockUser(app);
    await me.intake(items);
    await app.deliver();
    await me.intake(items);
    expect((await me.call('DELETE', '/api/users/me')).status).toBe(200);
    expect(await events(me.userId)).toMatchObject([{ processedAt: null }]);
    await app.deliver();
    expect((await events(me.userId))[0]?.processedAt).not.toBeNull();
  });

  it('delivers automatically with the worker on [CA-10]', async () => {
    const me = await stockUser(app);
    const worker = app.get(OutboxWorker);
    worker.start();
    try {
      await me.intake(items);
      await vi.waitFor(
        async () =>
          expect(
            await prisma.purchase.count({ where: { userId: me.userId } }),
          ).toBe(1),
        { timeout: 5000 },
      );
    } finally {
      await worker.stop();
    }
  });
});
