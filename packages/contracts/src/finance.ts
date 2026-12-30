import { z } from 'zod';

// Valores inválidos caem no período corrente, como no legado.
const year = z
  .string()
  .max(20)
  .optional()
  .meta({ description: 'Ano. Ausente ou inválido usa o ano corrente.' });
const month = z
  .string()
  .max(20)
  .optional()
  .meta({ description: 'Mês (1–12). Ausente ou inválido usa o mês corrente.' });

export const FinanceYearQuerySchema = z.object({ year });
export type FinanceYearQuery = z.infer<typeof FinanceYearQuerySchema>;

export const FinanceMonthQuerySchema = z.object({ year, month });
export type FinanceMonthQuery = z.infer<typeof FinanceMonthQuerySchema>;

export const FinanceCategorySpendSchema = z.object({
  category: z.string(),
  total: z.number(),
  lines: z.number(),
});
export type FinanceCategorySpend = z.infer<typeof FinanceCategorySpendSchema>;

export const FinancePurchaseSchema = z.object({
  id: z.string(),
  storeName: z.string().nullable(),
  purchasedAt: z.string(),
  totalAmount: z.number(),
  currency: z.string(),
});
export type FinancePurchase = z.infer<typeof FinancePurchaseSchema>;

export const FinanceSummaryResponseSchema = z.object({
  currency: z.string(),
  month: z.object({
    total: z.number(),
    count: z.number(),
    previousTotal: z.number(),
    deltaPercent: z.number(),
    projectedTotal: z.number(),
    from: z.string(),
    to: z.string(),
  }),
  byCategory: z.array(FinanceCategorySpendSchema),
  recentPurchases: z.array(FinancePurchaseSchema),
});
export type FinanceSummaryResponse = z.infer<
  typeof FinanceSummaryResponseSchema
>;

export const FinanceByCategoryResponseSchema = z.object({
  currency: z.string(),
  year: z.number(),
  month: z.number(),
  label: z.string(),
  from: z.string(),
  to: z.string(),
  byCategory: z.array(FinanceCategorySpendSchema),
});
export type FinanceByCategoryResponse = z.infer<
  typeof FinanceByCategoryResponseSchema
>;

export const FinanceSeriesResponseSchema = z.object({
  currency: z.string(),
  granularity: z.literal('month'),
  year: z.number(),
  series: z.array(
    z.object({
      year: z.number(),
      month: z.number(),
      label: z.string(),
      total: z.number(),
      count: z.number(),
    }),
  ),
});
export type FinanceSeriesResponse = z.infer<typeof FinanceSeriesResponseSchema>;

export const FinanceTipSchema = z.object({
  id: z.string(),
  severity: z.enum(['info', 'warning']),
  source: z.enum(['spend', 'consumption', 'generic']),
  message: z.string(),
  category: z.string().optional(),
  productId: z.string().nullable().optional(),
});
export type FinanceTip = z.infer<typeof FinanceTipSchema>;

export const FinanceTipsResponseSchema = z.object({
  tips: z.array(FinanceTipSchema),
  year: z.number(),
  month: z.number(),
});
export type FinanceTipsResponse = z.infer<typeof FinanceTipsResponseSchema>;
