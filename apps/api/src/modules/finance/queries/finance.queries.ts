import type {
  FinanceCategorySpend,
  FinancePurchase,
  StockStatus,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../../shared/database/transaction-runner.js';
import {
  scopeSql,
  type HouseholdScope,
} from '../../../shared/household-scope/household-scope.js';
import { monthKey, type MonthPeriod } from './finance-period.js';
import type { ConsumptionCost } from './finance-tips.js';

export interface MonthSpend {
  /** `AAAA-MM-01`. */
  month: string;
  total: number;
  count: number;
}

export type LabeledCategorySpend = FinanceCategorySpend & {
  label: string | null;
};

/** Consultas somente leitura sobre as views do financeiro. */
@Injectable()
export class FinanceQueries {
  constructor(
    @Inject(TransactionRunner)
    private readonly db: Pick<TransactionRunner, 'client'>,
  ) {}

  /** Totais dos meses em `[from, to)`. */
  monthlySpend(
    userIds: string[],
    from: MonthPeriod,
    to: MonthPeriod,
  ): Promise<MonthSpend[]> {
    return this.db.client.$queryRaw<MonthSpend[]>`
      SELECT to_char(month, 'YYYY-MM-DD') AS month,
             SUM(total)::float8 AS total,
             SUM(purchases_count)::int AS count
      FROM v_monthly_spend
      WHERE user_id = ANY(${userIds}::uuid[])
        AND month >= ${monthKey(from)}::date AND month < ${monthKey(to)}::date
      GROUP BY month`;
  }

  byCategory(
    userIds: string[],
    period: MonthPeriod,
  ): Promise<LabeledCategorySpend[]> {
    return this.db.client.$queryRaw<LabeledCategorySpend[]>`
      SELECT v.category::text AS category,
             SUM(v.total)::float8 AS total,
             SUM(v.lines_count)::int AS lines,
             c.label
      FROM v_monthly_spend_by_category v
      LEFT JOIN product_categories c ON c.code = v.category::text AND c.active
      WHERE v.user_id = ANY(${userIds}::uuid[]) AND v.month = ${monthKey(period)}::date
      GROUP BY v.category, c.label
      ORDER BY SUM(v.total) DESC, v.category::text COLLATE "C"`;
  }

  async recentPurchases(
    userIds: string[],
    limit: number,
  ): Promise<FinancePurchase[]> {
    const rows = await this.db.client.$queryRaw<
      (Omit<FinancePurchase, 'purchasedAt'> & { purchasedAt: Date })[]
    >`
      SELECT id::text AS id, NULLIF(store_name, '') AS "storeName",
             purchased_at AS "purchasedAt", total_amount::float8 AS "totalAmount",
             currency::text AS currency
      FROM purchases
      WHERE user_id = ANY(${userIds}::uuid[])
      ORDER BY purchased_at DESC, id
      LIMIT ${limit}`;
    return rows.map((r) => ({
      ...r,
      purchasedAt: r.purchasedAt.toISOString(),
    }));
  }

  consumptionCosts(scope: HouseholdScope): Promise<ConsumptionCost[]> {
    return this.db.client.$queryRaw<
      (ConsumptionCost & { status: StockStatus })[]
    >`
      SELECT product_id::text AS id, name, unit::text AS unit,
             stock_status AS status,
             weekly_usage::float8 AS "weeklyUsage",
             unit_price::float8 AS "unitPrice",
             weekly_cost::float8 AS "weeklyCost"
      FROM v_product_consumption_cost
      WHERE ${scopeSql(scope)}
      ORDER BY name, product_id`;
  }
}
