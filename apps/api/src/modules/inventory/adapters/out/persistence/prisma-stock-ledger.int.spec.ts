import { setTimeout as sleep } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../../../../test/test-db.js';
import { inventoryScope, type InventoryScope } from '../../../domain/scope.js';
import { Quantity } from '../../../domain/quantity.js';
import type { StockBalance } from '../../../domain/stock-balance.js';
import { PrismaStockLedger } from './prisma-stock-ledger.js';
import { TransactionalUnitOfWork } from './transactional-unit-of-work.js';

const un = (value: number) => Quantity.of(value, 'un');

describe('PrismaStockLedger', () => {
  let db: TestDb;
  let ledger: PrismaStockLedger;
  let uow: TransactionalUnitOfWork;

  const solo = async () => inventoryScope((await db.createUser()).id, null);
  const add = async (scope: InventoryScope, quantity: number) =>
    (
      await db.prisma.product.create({
        data: { ...scope, name: 'Arroz', quantity },
      })
    ).id;
  const stored = (id: string) =>
    db.prisma.product.findUniqueOrThrow({ where: { id } });
  const get = (balances: Map<string, StockBalance>, id: string) => {
    const balance = balances.get(id);
    if (!balance) throw new Error('missing balance');
    return balance;
  };
  const take = (
    scope: InventoryScope,
    ids: string[],
    amount: number,
    hold = 0,
  ) =>
    uow.run(async () => {
      const balances = await ledger.lock(scope, ids);
      if (hold) await sleep(hold);
      await ledger.save(
        scope,
        ids.map((id) => get(balances, id).decrease(un(amount))),
        { origin: 'stock_out', note: 'Teste' },
      );
    });

  beforeAll(async () => {
    db = await createTestDb();
    ledger = new PrismaStockLedger(db.tx);
    uow = new TransactionalUnitOfWork(db.tx);
  });
  afterAll(() => db.close());

  it('stores the balance and its movements in order [CA-06]', async () => {
    const scope = await solo();
    const id = await add(scope, 5);

    await uow.run(async () => {
      const added = get(await ledger.lock(scope, [id]), id).increase(un(3));
      const removed = added.balance.decrease(un(2));
      await ledger.save(scope, [added, removed], {
        origin: 'intake',
        note: 'Teste',
      });
    });

    const row = await stored(id);
    expect(row.quantity.toNumber()).toBe(6);
    expect(row.lastPurchasedAt).not.toBeNull();
    expect(row.lastConsumedAt).not.toBeNull();
    const movements = await ledger.recentMovements(scope, id, 10);
    expect(
      movements.map((m) => [m.type, m.before.value, m.after.value, m.note]),
    ).toEqual([
      ['out', 8, 6, 'Teste'],
      ['in', 5, 8, 'Teste'],
    ]);
  });

  it('serializes parallel changes to the same product [CA-07]', async () => {
    const scope = await solo();
    const id = await add(scope, 10);

    await Promise.all([take(scope, [id], 3, 150), take(scope, [id], 4, 150)]);

    expect((await stored(id)).quantity.toNumber()).toBe(3);
    const [second, first] = await ledger.recentMovements(scope, id, 10);
    expect(first?.before.value).toBe(10);
    expect(second?.before.value).toBe(first?.after.value);
    expect(second?.after.value).toBe(3);
  });

  it('avoids deadlocks with opposite product orders [CA-08]', async () => {
    const scope = await solo();
    const a = await add(scope, 10);
    const b = await add(scope, 10);

    for (let round = 0; round < 5; round++) {
      await Promise.all([
        take(scope, [a, b], 1, 20),
        take(scope, [b, a], 1, 20),
      ]);
    }

    expect((await stored(a)).quantity.toNumber()).toBe(0);
    expect((await stored(b)).quantity.toNumber()).toBe(0);
  });

  it('rolls everything back on failure [CA-09]', async () => {
    const scope = await solo();
    const id = await add(scope, 5);

    await expect(
      uow.run(async () => {
        await take(scope, [id], 2);
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect((await stored(id)).quantity.toNumber()).toBe(5);
    expect(await ledger.recentMovements(scope, id, 10)).toEqual([]);
    expect(
      await db.prisma.stockBalanceAudit.count({ where: { productId: id } }),
    ).toBe(1);
  });

  it('ignores products outside the scope or deleted', async () => {
    const owner = await solo();
    const other = await solo();
    const id = await add(owner, 5);
    const gone = await add(owner, 5);
    await take(owner, [id], 1);
    await db.prisma.product.update({
      where: { id: gone },
      data: { deletedAt: new Date() },
    });

    expect((await uow.run(() => ledger.lock(other, [id, 'nope']))).size).toBe(
      0,
    );
    expect((await uow.run(() => ledger.lock(owner, [gone]))).size).toBe(0);
    expect(await ledger.recentMovements(other, id, 10)).toEqual([]);
    expect((await ledger.recentOuts(other, [id], 10)).size).toBe(0);
  });

  it('attributes the audit to the actor and origin [CA-12]', async () => {
    const scope = await solo();
    const id = await add(scope, 5);

    await uow.run(async () => {
      await take(scope, [id], 1.25);
      // Uma escrita posterior na mesma transação não herda a autoria.
      await db.tx.client.product.update({
        where: { id },
        data: { quantity: 9 },
      });
    });

    const audits = await db.prisma.stockBalanceAudit.findMany({
      where: { productId: id },
      orderBy: { changedAt: 'asc' },
    });
    expect(
      audits.map((a) => [
        a.quantityBefore.toNumber(),
        a.quantityAfter.toNumber(),
        a.actorId,
        a.origin,
      ]),
    ).toEqual([
      [0, 5, null, 'unattributed'],
      [5, 3.75, scope.userId, 'stock_out'],
      [3.75, 9, null, 'unattributed'],
    ]);
    expect(audits[1]?.changedAt).toBeInstanceOf(Date);
  });

  it('refuses stale balances and use outside a transaction', async () => {
    const scope = await solo();
    const id = await add(scope, 5);
    const stale = get(await uow.run(() => ledger.lock(scope, [id])), id);
    await take(scope, [id], 1);

    await expect(
      uow.run(() =>
        ledger.save(scope, [stale.decrease(un(1))], { origin: 'stock_out' }),
      ),
    ).rejects.toThrow();
    await expect(ledger.lock(scope, [id])).rejects.toThrow();
    expect((await stored(id)).quantity.toNumber()).toBe(4);
  });

  it('reads recent outs and stores consumption stats', async () => {
    const scope = await solo();
    const id = await add(scope, 5);
    await take(scope, [id], 1);
    await take(scope, [id], 2);

    await ledger.saveConsumptionStats(scope, [
      { productId: id, avgWeeklyUsage: 1.5, consumptionCycleDays: 7 },
    ]);

    const outs = await ledger.recentOuts(scope, [id], 1);
    expect(outs.get(id)?.map((o) => o.quantity)).toEqual([2]);
    const row = await stored(id);
    expect(row.avgWeeklyUsage?.toNumber()).toBe(1.5);
    expect(row.consumptionCycleDays).toBe(7);
  });
});
