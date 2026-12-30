import { describe, expect, it } from 'vitest';
import {
  FinanceByCategoryResponseSchema,
  FinanceMonthQuerySchema,
  FinanceSeriesResponseSchema,
  FinanceSummaryResponseSchema,
  FinanceTipsResponseSchema,
} from './finance.js';

const range = {
  from: '2026-12-01T00:00:00.000Z',
  to: '2027-01-01T00:00:00.000Z',
};
const byCategory = [{ category: 'grocery', total: 10, lines: 1 }];

describe('finance contracts', () => {
  it('accepts responses in the legacy format [CA-11]', () => {
    const cases = [
      [
        FinanceSummaryResponseSchema,
        {
          currency: 'BRL',
          month: {
            total: 10,
            count: 1,
            previousTotal: 0,
            deltaPercent: 100,
            projectedTotal: 12,
            ...range,
          },
          byCategory,
          recentPurchases: [
            {
              id: 'p',
              storeName: null,
              purchasedAt: range.from,
              totalAmount: 10,
              currency: 'BRL',
            },
          ],
        },
      ],
      [
        FinanceByCategoryResponseSchema,
        {
          currency: 'BRL',
          year: 2026,
          month: 12,
          label: 'Dez',
          ...range,
          byCategory,
        },
      ],
      [
        FinanceSeriesResponseSchema,
        {
          currency: 'BRL',
          granularity: 'month',
          year: 2026,
          series: [{ year: 2026, month: 1, label: 'Jan', total: 0, count: 0 }],
        },
      ],
      [
        FinanceTipsResponseSchema,
        {
          tips: [
            {
              id: 'a',
              severity: 'info',
              source: 'spend',
              message: 'm',
              category: 'other',
            },
            {
              id: 'b',
              severity: 'warning',
              source: 'consumption',
              message: 'm',
              productId: 'p',
            },
          ],
          year: 2026,
          month: 12,
        },
      ],
    ] as const;
    for (const [schema, body] of cases)
      expect(schema.parse(body)).toEqual(body);
  });

  it('tolerates invalid periods [CA-05]', () => {
    expect(FinanceMonthQuerySchema.parse({ month: '13', year: 'x' })).toEqual({
      month: '13',
      year: 'x',
    });
    expect(
      FinanceMonthQuerySchema.safeParse({ month: ['1', '2'] }).success,
    ).toBe(false);
  });
});
