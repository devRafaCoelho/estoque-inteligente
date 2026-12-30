import type {
  FinanceByCategoryResponse,
  FinanceCategorySpend,
  FinanceSeriesResponse,
  FinanceSummaryResponse,
  FinanceTipsResponse,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import {
  HOUSEHOLD_SCOPE_RESOLVER,
  type HouseholdScopeResolver,
} from '../../shared/household-scope/household-scope.resolver.js';
import {
  FinanceQueries,
  type LabeledCategorySpend,
  type MonthSpend,
} from './queries/finance.queries.js';
import {
  currentPeriod,
  isSamePeriod,
  lastMonthOf,
  monthKey,
  monthLabel,
  monthPeriod,
  monthTrend,
  previousPeriod,
  resolvePeriod,
  resolveYear,
  type MonthPeriod,
  type PeriodParam,
} from './queries/finance-period.js';
import { buildFinanceTips } from './queries/finance-tips.js';

const CURRENCY = 'BRL';
const RECENT_LIMIT = 8;

export interface PeriodInput {
  year?: PeriodParam;
  month?: PeriodParam;
}

const rangeOf = ({ from, to }: MonthPeriod) => ({
  from: from.toISOString(),
  to: to.toISOString(),
});
const plain = (rows: LabeledCategorySpend[]): FinanceCategorySpend[] =>
  rows.map(({ category, total, lines }) => ({ category, total, lines }));
const spendOf = (rows: MonthSpend[], period: MonthPeriod) =>
  rows.find((r) => r.month === monthKey(period)) ?? { total: 0, count: 0 };

/** Leitura do financeiro, também oferecida a outros módulos. */
@Injectable()
export class FinanceReader {
  constructor(
    @Inject(FinanceQueries)
    private readonly queries: Pick<FinanceQueries, keyof FinanceQueries>,
    @Inject(HOUSEHOLD_SCOPE_RESOLVER)
    private readonly scopes: Pick<HouseholdScopeResolver, 'memberIds'>,
  ) {}

  async summary(
    scope: HouseholdScope,
    now = new Date(),
  ): Promise<FinanceSummaryResponse> {
    const users = await this.scopes.memberIds(scope);
    const period = currentPeriod(now);
    const [month, byCategory, recentPurchases] = await Promise.all([
      this.trend(users, period, now),
      this.queries.byCategory(users, period),
      this.queries.recentPurchases(users, RECENT_LIMIT),
    ]);
    return {
      currency: CURRENCY,
      month: { ...month, ...rangeOf(period) },
      byCategory: plain(byCategory),
      recentPurchases,
    };
  }

  async byCategory(
    scope: HouseholdScope,
    input: PeriodInput = {},
    now = new Date(),
  ): Promise<FinanceByCategoryResponse> {
    const period = resolvePeriod(input, now);
    const users = await this.scopes.memberIds(scope);
    return {
      currency: CURRENCY,
      year: period.year,
      month: period.month,
      label: period.label,
      ...rangeOf(period),
      byCategory: plain(await this.queries.byCategory(users, period)),
    };
  }

  async series(
    scope: HouseholdScope,
    input: PeriodInput = {},
    now = new Date(),
  ): Promise<FinanceSeriesResponse> {
    const year = resolveYear(input.year, now);
    const last = lastMonthOf(year, now);
    const users = await this.scopes.memberIds(scope);
    const rows = await this.queries.monthlySpend(
      users,
      monthPeriod(year, 1),
      monthPeriod(year, last + 1),
    );
    return {
      currency: CURRENCY,
      granularity: 'month',
      year,
      series: Array.from({ length: last }, (_, i) => {
        const { total, count } = spendOf(rows, monthPeriod(year, i + 1));
        return { year, month: i + 1, label: monthLabel(i + 1), total, count };
      }),
    };
  }

  async tips(
    scope: HouseholdScope,
    input: PeriodInput = {},
    now = new Date(),
  ): Promise<FinanceTipsResponse> {
    const period = resolvePeriod(input, now);
    const users = await this.scopes.memberIds(scope);
    const [byCategory, trend, products] = await Promise.all([
      this.queries.byCategory(users, period),
      isSamePeriod(period, currentPeriod(now))
        ? this.trend(users, period, now)
        : null,
      this.queries.consumptionCosts(scope),
    ]);
    return {
      tips: buildFinanceTips({ byCategory, trend, products }),
      year: period.year,
      month: period.month,
    };
  }

  private async trend(users: string[], period: MonthPeriod, now: Date) {
    const previous = previousPeriod(period);
    const rows = await this.queries.monthlySpend(
      users,
      previous,
      monthPeriod(period.year, period.month + 1),
    );
    const { total, count } = spendOf(rows, period);
    return {
      ...monthTrend(total, spendOf(rows, previous).total, now),
      count,
    };
  }
}
