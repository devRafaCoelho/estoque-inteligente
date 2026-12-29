import { MAX_THOUSANDTHS, Quantity } from './quantity.js';

// Cálculo portado do legado sem mudar as fórmulas. Usa `number` por ser
// uma estatística aproximada.

/** Mínimo de saídas para calcular o intervalo médio. */
export const MIN_OUTS_FOR_INTERVAL = 2;
/** Histórico mínimo para uma estimativa estável. */
export const MIN_OUTS_FOR_STABLE = 3;
/** Intervalos maiores são ignorados. */
export const MAX_INTERVAL_DAYS = 180;
export const MAX_OUTS_WINDOW = 24;
/** Saídas mais recentes consideradas por produto. */
export const OUTS_HISTORY_LIMIT = 100;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface OutMovement {
  readonly quantity: number;
  readonly at: Date;
}

export interface ConsumptionStats {
  readonly avgWeeklyUsage: number | null;
  readonly consumptionCycleDays: number;
  readonly outCount: number;
}

export interface ConsumptionSignals {
  readonly productId: string;
  readonly quantity: Quantity;
  readonly lastConsumedAt: Date | null;
  readonly avgWeeklyUsage: number | null;
  readonly consumptionCycleDays: number | null;
  readonly repurchaseDays: number | null;
}

export type EstimateSource = 'movements' | 'product' | 'repurchase_days';
export type EstimateConfidence = 'high' | 'medium' | 'low' | 'none';

export interface ConsumptionEstimate {
  readonly productId: string;
  readonly quantity: Quantity;
  readonly outCount: number;
  readonly avgWeeklyUsage: number | null;
  readonly expectedCycleDays: number | null;
  readonly lastConsumedAt: Date | null;
  readonly daysSinceLastOut: number | null;
  readonly overdueDays: number | null;
  readonly isOverdue: boolean;
  readonly source: EstimateSource | null;
  readonly confidence: EstimateConfidence;
  readonly stable: boolean;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

const daysBetween = (a: Date, b: Date) =>
  Math.max(0, (b.getTime() - a.getTime()) / MS_PER_DAY);

function median(sorted: readonly number[]): number {
  const mid = Math.floor(sorted.length / 2);
  const upper = sorted[mid] ?? 0;
  return sorted.length % 2 === 0 ? ((sorted[mid - 1] ?? 0) + upper) / 2 : upper;
}

/** Remove intervalos muito curtos ou longos em relação à mediana. */
export function trimIntervalOutliers(intervals: readonly number[]): number[] {
  if (intervals.length < 3) return [...intervals];
  const med = median([...intervals].sort((a, b) => a - b));
  if (med <= 0) return [...intervals];
  const filtered = intervals.filter((d) => d >= med * 0.4 && d <= med * 2.5);
  return filtered.length >= 2 ? filtered : [...intervals];
}

const normalize = (movements: readonly OutMovement[]): OutMovement[] =>
  movements
    .filter((m) => !Number.isNaN(m.at.getTime()))
    .map((m) => ({ quantity: m.quantity || 0, at: m.at }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());

export function listIntervalsDays(movements: readonly OutMovement[]): number[] {
  const sorted = normalize(movements).slice(-MAX_OUTS_WINDOW);
  if (sorted.length < MIN_OUTS_FOR_INTERVAL) return [];
  const intervals: number[] = [];
  let previous: OutMovement | undefined;
  for (const movement of sorted) {
    if (previous) {
      const days = daysBetween(previous.at, movement.at);
      if (days > 0 && days <= MAX_INTERVAL_DAYS) intervals.push(days);
    }
    previous = movement;
  }
  return trimIntervalOutliers(intervals);
}

export function averageIntervalDays(
  movements: readonly OutMovement[],
): number | null {
  const intervals = listIntervalsDays(movements);
  if (!intervals.length) return null;
  return intervals.reduce((sum, d) => sum + d, 0) / intervals.length;
}

export function averageWeeklyUsage(
  movements: readonly OutMovement[],
  now: Date,
): number | null {
  const sorted = normalize(movements);
  const first = sorted[0];
  const last = sorted.at(-1);
  if (!first || !last) return null;
  const total = sorted.reduce((sum, m) => sum + m.quantity, 0);
  const end = sorted.length >= MIN_OUTS_FOR_INTERVAL ? last.at : now;
  return (total / Math.max(1, daysBetween(first.at, end))) * 7;
}

/** Médias a guardar no produto, só com histórico estável. */
export function computeConsumptionStats(
  movements: readonly OutMovement[],
  now: Date,
): ConsumptionStats | null {
  const sorted = normalize(movements);
  if (sorted.length < MIN_OUTS_FOR_STABLE) return null;
  const interval = averageIntervalDays(sorted);
  if (interval === null || !Number.isFinite(interval)) return null;
  const weekly = averageWeeklyUsage(sorted, now);
  return {
    avgWeeklyUsage: weekly === null ? null : round1(weekly),
    consumptionCycleDays: Math.max(1, Math.round(interval)),
    outCount: sorted.length,
  };
}

function resolveConfidence(
  source: EstimateSource | null,
  outCount: number,
): EstimateConfidence {
  if (source === 'movements') {
    return outCount >= MIN_OUTS_FOR_STABLE ? 'high' : 'medium';
  }
  if (source === 'product') return 'medium';
  if (source === 'repurchase_days') return 'low';
  return 'none';
}

const isCycle = (days: number | null): days is number =>
  days !== null && Number.isFinite(days) && days >= 1;

export function estimateConsumption(
  product: ConsumptionSignals,
  movements: readonly OutMovement[],
  now: Date,
): ConsumptionEstimate {
  const normalized = normalize(movements);
  const lastConsumedAt =
    product.lastConsumedAt ?? normalized.at(-1)?.at ?? null;
  const daysSinceLastOut = lastConsumedAt
    ? Math.floor(daysBetween(lastConsumedAt, now))
    : null;

  const interval = averageIntervalDays(normalized);
  const weekly = averageWeeklyUsage(normalized, now);
  const storedWeekly = product.avgWeeklyUsage;
  const knownWeekly = weekly ?? storedWeekly;

  let expectedCycleDays: number | null = null;
  let avgWeeklyUsage: number | null = null;
  let source: EstimateSource | null = null;

  if (interval !== null && Number.isFinite(interval)) {
    expectedCycleDays = Math.max(1, Math.round(interval));
    avgWeeklyUsage = weekly !== null ? round1(weekly) : storedWeekly;
    source = 'movements';
  } else if (isCycle(product.consumptionCycleDays)) {
    expectedCycleDays = Math.round(product.consumptionCycleDays);
    avgWeeklyUsage = knownWeekly !== null ? round1(knownWeekly) : null;
    source = 'product';
  } else if (isCycle(product.repurchaseDays)) {
    expectedCycleDays = Math.round(product.repurchaseDays);
    avgWeeklyUsage = knownWeekly !== null ? round1(knownWeekly) : null;
    source = 'repurchase_days';
  } else if (knownWeekly !== null) {
    avgWeeklyUsage = round1(knownWeekly);
    source = weekly !== null ? 'movements' : 'product';
  }

  const outCount = normalized.length;
  const overdueDays =
    expectedCycleDays !== null && daysSinceLastOut !== null
      ? daysSinceLastOut - expectedCycleDays
      : null;

  return {
    productId: product.productId,
    quantity: product.quantity,
    outCount,
    avgWeeklyUsage,
    expectedCycleDays,
    lastConsumedAt,
    daysSinceLastOut,
    overdueDays,
    isOverdue:
      overdueDays !== null && overdueDays >= 0 && !product.quantity.isZero,
    source,
    confidence: resolveConfidence(source, outCount),
    stable: source === 'movements' && outCount >= MIN_OUTS_FOR_STABLE,
  };
}

/** Quantidade usual de uma baixa, limitada ao saldo quando há saldo. */
export function suggestedQuantity(
  estimate: Pick<
    ConsumptionEstimate,
    'avgWeeklyUsage' | 'expectedCycleDays' | 'quantity'
  >,
): Quantity | null {
  const weekly = estimate.avgWeeklyUsage ?? 0;
  const cycle = estimate.expectedCycleDays ?? 0;
  if (!Number.isFinite(weekly) || weekly <= 0) return null;

  const raw =
    Number.isFinite(cycle) && cycle > 0 ? weekly * (cycle / 7) : weekly;
  if (!Number.isFinite(raw) || raw <= 0) return null;

  let qty = round1(raw);
  if (qty >= 1) {
    const nearest = Math.round(qty);
    if (Math.abs(qty - nearest) < 0.15) qty = nearest;
  }
  const stock = estimate.quantity.value;
  if (stock > 0) qty = Math.min(qty, stock);
  if (qty <= 0) return null;

  return Quantity.of(
    Math.min(qty, MAX_THOUSANDTHS / 1000),
    estimate.quantity.unit,
  );
}
