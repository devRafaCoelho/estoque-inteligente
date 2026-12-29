import { describe, expect, it } from 'vitest';
import {
  averageIntervalDays,
  averageWeeklyUsage,
  computeConsumptionStats,
  estimateConsumption,
  listIntervalsDays,
  MAX_OUTS_WINDOW,
  suggestedQuantity,
  trimIntervalOutliers,
  type ConsumptionSignals,
  type OutMovement,
} from './consumption-estimate.js';
import { Quantity, type StockUnit } from './quantity.js';

const day = (n: number) => new Date(Date.UTC(2026, 0, n, 12));
const outs = (...days: number[]): OutMovement[] =>
  days.map((n) => ({ quantity: 1, at: day(n) }));
const product = (
  quantity: number,
  unit: StockUnit,
  extra: Partial<ConsumptionSignals> = {},
): ConsumptionSignals => ({
  productId: 'p1',
  quantity: Quantity.of(quantity, unit),
  lastConsumedAt: day(1),
  avgWeeklyUsage: null,
  consumptionCycleDays: null,
  repurchaseDays: null,
  ...extra,
});
const suggest = (
  avgWeeklyUsage: number | null,
  expectedCycleDays: number | null,
  stock: number,
) =>
  suggestedQuantity({
    avgWeeklyUsage,
    expectedCycleDays,
    quantity: Quantity.of(stock, 'kg'),
  });

describe('consumption estimate', () => {
  it('computes the average interval and weekly usage [CA-10]', () => {
    const movements = outs(1, 8, 15);

    expect(averageIntervalDays(movements)).toBe(7);
    expect(averageWeeklyUsage(movements, day(15))).toBeCloseTo(1.5);
  });

  it('falls back to the stored cycle [CA-10]', () => {
    const estimate = estimateConsumption(
      product(5, 'kg', {
        consumptionCycleDays: 7,
        avgWeeklyUsage: 1.5,
        repurchaseDays: 21,
      }),
      [],
      day(10),
    );

    expect(estimate).toMatchObject({
      expectedCycleDays: 7,
      source: 'product',
      daysSinceLastOut: 9,
      isOverdue: true,
      overdueDays: 2,
    });
  });

  it('prefers history over repurchase days [CA-10]', () => {
    const estimate = estimateConsumption(
      product(2, 'l', { lastConsumedAt: day(8), repurchaseDays: 7 }),
      outs(1, 4, 8),
      day(12),
    );

    expect(estimate).toMatchObject({
      source: 'movements',
      expectedCycleDays: 4,
      isOverdue: true,
      stable: true,
      confidence: 'high',
    });
  });

  it('does not mark empty products as overdue [CA-10]', () => {
    const estimate = estimateConsumption(
      product(0, 'l', { consumptionCycleDays: 3, avgWeeklyUsage: 1 }),
      [],
      day(10),
    );

    expect(estimate.isOverdue).toBe(false);
  });

  it('falls back to repurchase days without history [CA-10]', () => {
    const estimate = estimateConsumption(
      product(3, 'un', { repurchaseDays: 14 }),
      [],
      day(20),
    );

    expect(estimate).toMatchObject({
      source: 'repurchase_days',
      expectedCycleDays: 14,
      confidence: 'low',
      stable: false,
      isOverdue: true,
    });
  });

  it('invents nothing without history [CA-10]', () => {
    const estimate = estimateConsumption(
      product(2, 'un', { lastConsumedAt: null }),
      [],
      day(10),
    );

    expect(estimate).toMatchObject({
      expectedCycleDays: null,
      source: null,
      isOverdue: false,
    });
  });

  it('has no stats to store with fewer than three outs [CA-10]', () => {
    expect(computeConsumptionStats([], day(10))).toBeNull();
    expect(computeConsumptionStats(outs(1, 8), day(10))).toBeNull();
  });

  it('discards outlier intervals [CA-10]', () => {
    expect(trimIntervalOutliers([7, 7, 105])).toEqual([7, 7]);
    expect(averageIntervalDays(outs(1, 8, 15, 120))).toBe(7);
  });

  it('computes stats from a stable history [CA-10]', () => {
    expect(computeConsumptionStats(outs(1, 8, 15), day(15))).toEqual({
      avgWeeklyUsage: 1.5,
      consumptionCycleDays: 7,
      outCount: 3,
    });
  });

  it('considers only the 24 most recent outs for intervals', () => {
    const movements = outs(...Array.from({ length: 30 }, (_, i) => i + 1));

    expect(listIntervalsDays(movements)).toHaveLength(MAX_OUTS_WINDOW - 1);
  });
});

describe('suggestedQuantity', () => {
  it('derives the usual quantity from usage and cycle [CA-10]', () => {
    const suggestion = suggest(1, 7, 5);

    expect(suggestion?.value).toBe(1);
    expect(suggestion?.unit).toBe('kg');
  });

  it('caps the suggestion at the current stock [CA-10]', () => {
    expect(suggest(4, 7, 2)?.value).toBe(2);
  });

  it('returns null without usage [CA-10]', () => {
    expect(suggest(null, 7, 3)).toBeNull();
  });

  it('suggests from an estimate built on history [CA-10]', () => {
    const estimate = estimateConsumption(
      product(5, 'kg'),
      outs(1, 8, 15),
      day(22),
    );

    expect(estimate.expectedCycleDays).toBe(7);
    expect(suggestedQuantity(estimate)?.value).toBe(1.5);
    expect(suggest(2, 7, 4)?.value).toBe(2);
    expect(suggest(7, 3, 6)?.value).toBe(3);
  });
});
