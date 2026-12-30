// Todos os períodos são delimitados em UTC.

const LABELS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export type PeriodParam = string | number | undefined;

export interface MonthPeriod {
  year: number;
  /** 1–12. */
  month: number;
  label: string;
  from: Date;
  to: Date;
}

export interface MonthTrend {
  total: number;
  previousTotal: number;
  deltaPercent: number;
  projectedTotal: number;
}

export const monthLabel = (month: number) => LABELS[month - 1] ?? '';

export function monthPeriod(year: number, month: number): MonthPeriod {
  const from = new Date(Date.UTC(year, month - 1, 1));
  return {
    year: from.getUTCFullYear(),
    month: from.getUTCMonth() + 1,
    label: monthLabel(from.getUTCMonth() + 1),
    from,
    to: new Date(Date.UTC(year, month, 1)),
  };
}

export const currentPeriod = (now: Date) =>
  monthPeriod(now.getUTCFullYear(), now.getUTCMonth() + 1);

export const previousPeriod = ({ year, month }: MonthPeriod) =>
  monthPeriod(year, month - 1);

/** Chave da coluna `month` das views. */
export const monthKey = ({ from }: MonthPeriod) =>
  from.toISOString().slice(0, 10);

export function resolveYear(year: PeriodParam, now: Date): number {
  const value = Number(year);
  return Number.isInteger(value) && value >= 1970 && value <= 9998
    ? value
    : now.getUTCFullYear();
}

export function resolvePeriod(
  { year, month }: { year?: PeriodParam; month?: PeriodParam },
  now: Date,
): MonthPeriod {
  const current = currentPeriod(now);
  const targetYear = resolveYear(year, now);
  const target = Number(month);
  const valid =
    Number.isInteger(target) &&
    target >= 1 &&
    target <= 12 &&
    !(targetYear === current.year && target > current.month);
  return monthPeriod(targetYear, valid ? target : current.month);
}

export const isSamePeriod = (a: MonthPeriod, b: MonthPeriod) =>
  a.year === b.year && a.month === b.month;

export const lastMonthOf = (year: number, now: Date) =>
  year === now.getUTCFullYear() ? now.getUTCMonth() + 1 : 12;

export function percentDelta(current: number, previous: number): number {
  if (previous <= 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function projectMonth(total: number, now: Date): number {
  const days = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return Math.round((total / now.getUTCDate()) * days * 100) / 100;
}

export const monthTrend = (
  total: number,
  previousTotal: number,
  now: Date,
): MonthTrend => ({
  total,
  previousTotal,
  deltaPercent: percentDelta(total, previousTotal),
  projectedTotal: projectMonth(total, now),
});
