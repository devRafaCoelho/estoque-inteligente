import {
  FinanceByCategoryResponseSchema,
  FinanceSeriesResponseSchema,
  FinanceSummaryResponseSchema,
  FinanceTipsResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser, type StockUser } from './stock-flows.js';

describe('finance routes', () => {
  let app: ContractApp;
  const now = new Date();
  const previous = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 15),
  ).toISOString();
  const buy = async (who: StockUser, price: number, extra: object = {}) => {
    const done = await who.intake(
      [{ name: 'Arroz', quantity: 1, unitPrice: price, category: 'grocery' }],
      extra,
    );
    await app.deliver();
    return done.products[0]?.id ?? '';
  };
  const summary = (who: StockUser) =>
    app.ok(
      who.call('GET', '/api/finance/summary'),
      FinanceSummaryResponseSchema,
    );

  beforeAll(async () => {
    app = await startContractApp();
  });
  afterAll(() => app.close());

  it('serves every report [CA-02] [CA-03] [CA-04] [CA-05] [CA-06]', async () => {
    const me = await stockUser(app);
    await buy(me, 100, { purchasedAt: previous });
    const id = await buy(me, 150);
    await app.get(PrismaService).product.update({
      where: { id },
      data: { avgWeeklyUsage: 2, minQuantity: 5 },
    });

    expect(await summary(me)).toMatchObject({
      month: { total: 150, count: 1, previousTotal: 100, deltaPercent: 50 },
      byCategory: [{ category: 'grocery', total: 150, lines: 1 }],
      recentPurchases: [{ totalAmount: 150 }, { totalAmount: 100 }],
    });
    expect(
      await app.ok(
        me.call('GET', '/api/finance/by-category?month=13'),
        FinanceByCategoryResponseSchema,
      ),
    ).toMatchObject({
      month: now.getUTCMonth() + 1,
      byCategory: [{ total: 150 }],
    });
    const series = (query: string) =>
      app.ok(
        me.call('GET', `/api/finance/series${query}`),
        FinanceSeriesResponseSchema,
      );
    expect((await series('?year=2020')).series).toHaveLength(12);
    expect((await series('')).series).toHaveLength(now.getUTCMonth() + 1);
    const { tips } = await app.ok(
      me.call('GET', '/api/finance/tips'),
      FinanceTipsResponseSchema,
    );
    expect(tips.map((t) => t.id)).toEqual([
      'category_share',
      'month_up',
      'consumption_low_out_cost',
    ]);
  });

  it('shares spending within the household only [CA-07]', async () => {
    const owner = await stockUser(app);
    const member = await stockUser(app);
    const outsider = await stockUser(app);
    await owner.household(member);
    await buy(owner, 10);
    await buy(member, 5);
    await buy(outsider, 99);
    expect((await summary(member)).month.total).toBe(15);
  });

  it('answers the assistant [CA-10]', async () => {
    const me = await stockUser(app);
    await buy(me, 42);
    const res = await me.call('POST', '/api/chat/messages', {
      message: 'me dê uma dica',
    });
    expect(res.status).toBeLessThan(300);
    const { reply } = (await res.json()) as {
      reply: { content: string; payload: object };
    };
    expect(reply.content).toContain('R$ 42,00');
    expect(reply.payload).toMatchObject({
      type: 'finance_tip',
      month: { total: 42 },
    });
  });

  it('requires auth and left the legacy app [CA-11]', async () => {
    const me = await stockUser(app);
    await app.fail(app.call('GET', '/api/finance/summary'), 401);
    await app.expectMigrated(
      ['summary', 'by-category', 'series', 'tips'].map((r) => [
        'GET',
        `/api/finance/${r}`,
      ]),
      me.token,
    );
  });
});
