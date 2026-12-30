import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { countQueries } from '../../../test/count-queries.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import {
  householdScope,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import { DashboardStatsQuery } from './dashboard-stats.query.js';

describe('DashboardStatsQuery', () => {
  let db: TestDb;
  let query: DashboardStatsQuery;
  const solo = async () => householdScope((await db.createUser()).id, null);
  const product = (
    scope: HouseholdScope,
    name: string,
    quantity: number,
    extra: {
      minQuantity?: number;
      active?: boolean;
      deletedAt?: Date;
    } = {},
  ) =>
    db.prisma.product.create({
      data: { ...scope, name, quantity, minQuantity: 5, ...extra },
    });
  const alert = (
    scope: HouseholdScope,
    title: string,
    minute = 0,
    readAt: Date | null = null,
  ) =>
    db.prisma.notification.create({
      data: {
        userId: scope.userId,
        type: 'system',
        title,
        body: 'Aviso',
        payload: { minute },
        readAt,
        createdAt: new Date(Date.UTC(2026, 0, 1, 0, minute)),
      },
    });

  beforeAll(async () => {
    db = await createTestDb();
    query = new DashboardStatsQuery(db.tx);
  });
  afterAll(() => db.close());

  it('counts only active products [CA-01]', async () => {
    const me = await solo();
    expect((await query.execute(me)).stats).toEqual({
      total: 0,
      ok: 0,
      low: 0,
      out: 0,
      unreadNotifications: 0,
    });
    await product(me, 'A', 6);
    await product(me, 'B', 5);
    await product(me, 'C', 0, { minQuantity: 0 });
    await product(me, 'D', 0, { active: false });
    await product(me, 'E', 0, { deletedAt: new Date() });
    await product(await solo(), 'F', 0);
    const { stats, criticalProducts } = await query.execute(me);
    expect(stats).toMatchObject({ total: 3, ok: 1, low: 1, out: 1 });
    expect(criticalProducts).toMatchObject([
      { name: 'C', stockStatus: 'out' },
      { name: 'B', stockStatus: 'low' },
    ]);
  });

  it('lists the four lowest balances [CA-02]', async () => {
    const me = await solo();
    for (const q of [4, 2, 0, 3, 1, 2.5]) {
      await product(me, `P${q}`, q);
    }
    const { criticalProducts } = await query.execute(me);
    expect(criticalProducts.map((p) => p.quantity)).toEqual([0, 1, 2, 2.5]);
  });

  it('shows only my latest unread alerts [CA-03]', async () => {
    const me = await solo();
    for (let i = 0; i < 7; i++) await alert(me, `N${i}`, i);
    await alert(me, 'Lido', 30, new Date());
    await alert(await solo(), 'Alheio', 40);
    const { stats, recentAlerts } = await query.execute(me);
    expect(stats.unreadNotifications).toBe(7);
    expect(recentAlerts.map((a) => a.title)).toEqual([
      'N6',
      'N5',
      'N4',
      'N3',
      'N2',
    ]);
    expect(recentAlerts[0]).toMatchObject({
      payload: { minute: 6 },
      readAt: null,
      unread: true,
      createdAt: '2026-01-01T00:06:00.000Z',
    });
  });

  it('counts household products but personal alerts [CA-04]', async () => {
    const owner = await solo();
    const home = await db.prisma.household.create({
      data: { name: 'Casa', ownerUserId: owner.userId },
    });
    const inHome = householdScope(owner.userId, home.id);
    await product(inHome, 'A', 1);
    await alert(inHome, 'Do dono');
    const member = householdScope((await solo()).userId, home.id);
    expect((await query.execute(member)).stats).toMatchObject({
      total: 1,
      unreadNotifications: 0,
    });
  });

  it('uses fixed statements and writes nothing [CA-06]', async () => {
    const few = await solo();
    const many = await solo();
    await product(few, 'A', 0);
    await db.prisma.product.createMany({
      data: Array.from({ length: 30 }, (_, i) => ({
        ...many,
        name: `P${i}`,
      })),
    });
    await alert(many, 'N');
    const snapshot = () =>
      Promise.all([
        db.prisma.product.findMany({ orderBy: { id: 'asc' } }),
        db.prisma.notification.findMany({ orderBy: { id: 'asc' } }),
      ]);
    const before = await snapshot();
    const used = await countQueries(() => query.execute(many));
    expect(used).toBe(3);
    expect(used).toBe(await countQueries(() => query.execute(few)));
    expect(await snapshot()).toEqual(before);
  });
});
