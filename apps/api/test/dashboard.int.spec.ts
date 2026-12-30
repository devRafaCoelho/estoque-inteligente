import {
  DashboardStatsResponseSchema,
  ProductListResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NotificationsFacade } from '../src/modules/notifications/adapters/in/notifications.facade.js';
import { DASHBOARD_ALERTS_REFRESH } from '../src/modules/dashboard/dashboard.collaborators.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser, type StockUser } from './stock-flows.js';

const PATH = '/api/dashboard/stats';

describe('dashboard route', () => {
  let app: ContractApp;
  let broken = false;
  const stats = (who: StockUser) =>
    app.ok(who.call('GET', PATH), DashboardStatsResponseSchema);

  beforeAll(async () => {
    app = await startContractApp([
      [
        DASHBOARD_ALERTS_REFRESH,
        {
          evaluate: async (userId: string) => {
            if (broken) throw new TypeError('monitor down');
            await app.get(NotificationsFacade).evaluate(userId);
          },
        },
      ],
    ]);
  });
  afterAll(() => app.close());

  it('refreshes alerts and survives failures [CA-05]', async () => {
    const me = await stockUser(app);
    const productId = await me.product('Arroz', 0);
    const first = await stats(me);
    expect(first.stats.unreadNotifications).toBe(1);
    expect(first.recentAlerts).toMatchObject([{ productId, unread: true }]);

    broken = true;
    try {
      expect(await stats(me)).toEqual(first);
    } finally {
      broken = false;
    }
    expect(app.logs()).toContainEqual(
      expect.objectContaining({
        event: 'dashboard.alerts_failed',
        userId: me.userId,
        error: 'TypeError',
      }),
    );
  });

  it('agrees with the catalog [CA-01]', async () => {
    const me = await stockUser(app);
    const id = await me.product('Arroz', 2, {
      minQuantity: 2,
      avgUnitPrice: 9.9,
    });
    await app.get(PrismaService).product.update({
      where: { id },
      data: {
        lastPurchasedAt: new Date(),
        avgWeeklyUsage: 1.5,
        repurchaseDays: 7,
      },
    });
    await me.product('Leite', 0, { minQuantity: 0 });
    await me.product('Sal', 3, { minQuantity: 2 });
    const { products } = await app.ok(
      me.call('GET', '/api/products'),
      ProductListResponseSchema,
    );
    const { stats: counts, criticalProducts } = await stats(me);
    for (const status of ['ok', 'low', 'out'] as const) {
      expect(counts[status]).toBe(
        products.filter((p) => p.stockStatus === status).length,
      );
    }
    expect(criticalProducts).toEqual(
      products
        .filter((p) => p.stockStatus !== 'ok')
        .sort((a, b) => a.quantity - b.quantity),
    );
  });

  it('requires auth and left the legacy app [CA-07]', async () => {
    const me = await stockUser(app);
    await app.fail(app.call('GET', PATH), 401);
    await app.expectMigrated([['GET', PATH]], me.token);
  });
});
