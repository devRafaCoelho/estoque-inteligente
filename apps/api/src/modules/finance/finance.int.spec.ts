import type { ProductCategory } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { countQueries } from '../../../test/count-queries.js';
import { intakeEvent } from '../../../test/event-fixtures.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { seedCatalogs } from '../../shared/database/seed-catalogs.js';
import {
  householdScope,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import { EventConsumers } from '../../shared/outbox/event-consumers.js';
import { FinanceReader } from './finance-reader.js';
import { PurchaseConsumer } from './purchase.consumer.js';
import { PurchaseRepository } from './purchase.repository.js';
import { FinanceQueries } from './queries/finance.queries.js';

const now = new Date('2026-06-10T12:00:00Z');
type Line = [number, ProductCategory | null];

describe('finance module', () => {
  let db: TestDb;
  let consumer: PurchaseConsumer;
  let reader: FinanceReader;
  const members = new Map<string, string[]>();
  const logger = { info: vi.fn(), warn: vi.fn() };

  const solo = async () => householdScope((await db.createUser()).id, null);
  const spend = (scope: HouseholdScope, at: string, ...lines: Line[]) =>
    db.prisma.purchase.create({
      data: {
        userId: scope.userId,
        purchasedAt: new Date(at),
        totalAmount: lines.reduce((s, [v]) => s + v, 0),
        purchaseItems: {
          create: lines.map(([lineTotal, category]) => ({
            name: 'Item',
            quantity: 1,
            unit: 'un' as const,
            lineTotal,
            category,
          })),
        },
      },
    });
  const product = (
    scope: HouseholdScope,
    name: string,
    extra: { avgUnitPrice?: number | null; active?: boolean } = {},
  ) =>
    db.prisma.product.create({
      data: {
        ...scope,
        name,
        quantity: 0,
        avgWeeklyUsage: 4,
        avgUnitPrice: 5,
        ...extra,
      },
    });

  beforeAll(async () => {
    db = await createTestDb();
    await seedCatalogs(db.prisma);
    const consumers = new EventConsumers();
    consumer = new PurchaseConsumer(
      consumers,
      new PurchaseRepository(db.tx),
      logger,
    );
    consumer.onModuleInit();
    reader = new FinanceReader(new FinanceQueries(db.tx), {
      memberIds: async (s) => members.get(s.userId) ?? [s.userId],
    });
  });
  afterAll(() => db.close());

  it('records one purchase with priced lines only [CA-01]', async () => {
    const { userId } = await solo();
    const { id: intakeId } = await db.prisma.stockIntake.create({
      data: { userId, source: 'manual' },
    });
    const { id: productId } = await db.prisma.product.create({
      data: { userId, name: 'Arroz' },
    });
    const base = intakeEvent(userId, { intakeId, storeName: null });
    const [priced] = base.items;
    if (!priced) throw new Error('fixture');
    const free = {
      ...priced,
      name: 'Pão',
      unitPriceCents: null,
      totalCents: null,
    };
    const event = { ...base, items: [{ ...priced, productId }, free] };

    await db.tx.run(() => consumer.handle(event));
    await db.tx.run(() => consumer.handle(event));
    await db.tx.run(() =>
      consumer.handle(intakeEvent(userId, { purchaseId: null, items: [free] })),
    );

    const rows = await db.prisma.purchase.findMany({
      where: { userId },
      include: { purchaseItems: true },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: event.purchaseId, intakeId });
    expect(rows[0]?.totalAmount.toNumber()).toBe(9);
    expect(rows[0]?.purchaseItems).toMatchObject([
      { productId, name: 'Arroz', category: 'grocery' },
    ]);
    expect(rows[0]?.purchaseItems[0]?.unitPrice?.toNumber()).toBe(4.5);
  });

  it('summarizes the month against the previous one [CA-02] [CA-03]', async () => {
    const scope = await solo();
    await spend(scope, '2026-05-20T10:00:00Z', [100, 'grocery']);
    await spend(scope, '2026-06-02T10:00:00Z', [100, 'grocery'], [20, null]);
    await spend(scope, '2026-06-03T10:00:00Z', [30, 'dairy']);

    const summary = await reader.summary(scope, now);
    expect(summary.month).toMatchObject({
      total: 150,
      count: 2,
      previousTotal: 100,
      deltaPercent: 50,
      projectedTotal: 450,
    });
    expect(summary.byCategory).toEqual([
      { category: 'grocery', total: 100, lines: 1 },
      { category: 'dairy', total: 30, lines: 1 },
      { category: 'other', total: 20, lines: 1 },
    ]);
    expect(summary.recentPurchases.map((p) => p.totalAmount)).toEqual([
      30, 120, 100,
    ]);

    const { series } = await reader.series(scope, {}, now);
    expect(series).toHaveLength(6);
    expect(series[0]).toMatchObject({ total: 0, count: 0 });
    expect(series[4]).toMatchObject({ month: 5, total: 100, count: 1 });
  });

  it('assigns purchases to their UTC month [CA-08]', async () => {
    const scope = await solo();
    await spend(scope, '2026-05-31T23:59:59.999Z', [10, 'other']);
    await spend(scope, '2026-05-31T21:00:00-03:00', [7, 'other']);
    const may = await reader.byCategory(scope, { year: 2026, month: 5 }, now);
    expect(may.byCategory[0]?.total).toBe(10);
    expect((await reader.summary(scope, now)).month.total).toBe(7);
  });

  it('sums household members only [CA-07]', async () => {
    const a = await solo();
    const b = await solo();
    const outsider = await solo();
    const { id } = await db.prisma.household.create({
      data: { name: 'Casa', ownerUserId: a.userId },
    });
    members.set(a.userId, [a.userId, b.userId]);
    const home = householdScope(a.userId, id);
    await spend(a, '2026-06-02T00:00:00Z', [10, 'grocery']);
    await spend(b, '2026-06-02T00:00:00Z', [15, 'grocery']);
    await spend(outsider, '2026-06-02T00:00:00Z', [99, 'grocery']);
    await product(outsider, 'Alheio');

    const summary = await reader.summary(home, now);
    expect(summary.month).toMatchObject({ total: 25, count: 2 });
    expect(summary.byCategory).toEqual([
      { category: 'grocery', total: 25, lines: 2 },
    ]);
    const { tips } = await reader.tips(home, {}, now);
    expect(tips.map((t) => t.id)).toEqual(['category_share']);
    expect(tips[0]?.message).toContain('Mercearia');
  });

  it('builds tips from eligible products [CA-06]', async () => {
    const scope = await solo();
    await spend(scope, '2026-06-02T00:00:00Z', [10, 'grocery']);
    const { id } = await product(scope, 'Leite');
    await product(scope, 'Sem preço', { avgUnitPrice: null });
    await product(scope, 'Inativo', { active: false });
    const { tips } = await reader.tips(scope, {}, now);
    expect(tips).toMatchObject([
      { id: 'category_share' },
      { id: 'consumption_low_out_cost', productId: id },
    ]);
    expect(tips[1]?.message).toContain('R$ 20,00');
  });

  it('uses a fixed number of queries [CA-09]', async () => {
    const scope = await solo();
    const fill = async (n: number) => {
      for (let i = 0; i < n; i++) {
        await spend(scope, '2026-06-02T00:00:00Z', [10, 'grocery']);
        await product(scope, `Item ${i}`);
      }
    };
    const read = async () => {
      await reader.summary(scope, now);
      await reader.tips(scope, {}, now);
    };
    await fill(1);
    const few = await countQueries(read);
    expect(few).toBeGreaterThan(0);
    await fill(12);
    expect(await countQueries(read)).toBe(few);
  });
});
