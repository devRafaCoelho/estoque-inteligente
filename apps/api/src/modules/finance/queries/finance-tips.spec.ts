import { describe, expect, it } from 'vitest';
import { buildFinanceTips, type ConsumptionCost } from './finance-tips.js';

const product = (extra: Partial<ConsumptionCost> = {}): ConsumptionCost => ({
  id: 'p1',
  name: 'Leite',
  unit: 'l',
  status: 'out',
  weeklyUsage: 4,
  unitPrice: 5,
  weeklyCost: 20,
  ...extra,
});
const rice = product({
  id: 'p2',
  name: 'Arroz',
  unit: 'kg',
  status: 'ok',
  weeklyUsage: 1.5,
  unitPrice: 6,
  weeklyCost: 9,
});
const byCategory = [
  { category: 'grocery', total: 200, label: 'Mercearia' },
  { category: 'dairy', total: 50 },
];
const trend = {
  total: 250,
  previousTotal: 180,
  deltaPercent: 38.9,
  projectedTotal: 300,
};

describe('buildFinanceTips', () => {
  it('reproduces the legacy scenario [CA-06]', () => {
    expect(
      buildFinanceTips({ byCategory, trend, products: [rice, product()] }),
    ).toEqual([
      {
        id: 'category_share',
        severity: 'info',
        source: 'spend',
        message: 'A categoria "Mercearia" representa 80% dos gastos do mês.',
        category: 'grocery',
      },
      {
        id: 'month_up',
        severity: 'warning',
        source: 'spend',
        message: 'Você gastou R$ 70,00 a mais neste mês do que no anterior.',
      },
      {
        id: 'consumption_low_out_cost',
        severity: 'warning',
        source: 'consumption',
        productId: 'p1',
        message:
          '"Leite" está zerado e, pelo seu uso (~4 l/sem. a R$ 5,00), isso pesa cerca de R$ 20,00 por semana se você repor no ritmo usual.',
      },
    ]);
  });

  it('covers projection, bundles and heavy usage [CA-06]', () => {
    const tips = buildFinanceTips({
      byCategory,
      trend: { ...trend, deltaPercent: 5 },
      products: [product(), { ...rice, status: 'low' }],
    });
    expect(tips.map((t) => t.id)).toEqual([
      'category_share',
      'month_projection',
      'consumption_low_out_cost',
      'consumption_low_out_bundle',
    ]);
    expect(tips[3]?.message).toContain('2 itens');
    expect(tips[3]?.message).toContain('R$ 29,00');
    expect(
      buildFinanceTips({
        byCategory: [],
        trend: null,
        products: [product({ status: 'ok' })],
      }).map((t) => t.id),
    ).toEqual(['no_purchases', 'consumption_heavy_usage']);
  });

  it('falls back to a generic tip', () => {
    const even = ['a', 'b', 'c', 'd'].map((category) => ({
      category,
      total: 10,
    }));
    expect(
      buildFinanceTips({ byCategory: even, trend: null, products: [rice] }),
    ).toMatchObject([{ id: 'generic_safe' }]);
  });
});
