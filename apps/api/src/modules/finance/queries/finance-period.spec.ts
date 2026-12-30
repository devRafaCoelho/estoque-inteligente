import { describe, expect, it } from 'vitest';
import {
  lastMonthOf,
  monthKey,
  monthTrend,
  percentDelta,
  previousPeriod,
  resolvePeriod,
  resolveYear,
} from './finance-period.js';

const now = new Date('2026-06-10T23:30:00Z');

describe('finance period', () => {
  it('delimits months in UTC', () => {
    const period = resolvePeriod({ year: '2025', month: '12' }, now);
    expect(period).toMatchObject({ year: 2025, month: 12, label: 'Dez' });
    expect(period.from.toISOString()).toBe('2025-12-01T00:00:00.000Z');
    expect(period.to.toISOString()).toBe('2026-01-01T00:00:00.000Z');
    expect(monthKey(previousPeriod(resolvePeriod({ month: '1' }, now)))).toBe(
      '2025-12-01',
    );
  });

  it.each(['13', '0', '2.5', 'abc', '7', ''])(
    'falls back to the current month for %j [CA-05]',
    (month) => {
      expect(resolvePeriod({ month }, now)).toMatchObject({
        year: 2026,
        month: 6,
      });
    },
  );

  it('bounds years and the series [CA-04]', () => {
    expect(resolveYear('1969', now)).toBe(2026);
    expect(resolveYear('2024', now)).toBe(2024);
    expect(lastMonthOf(2026, now)).toBe(6);
    expect(lastMonthOf(2025, now)).toBe(12);
  });

  it('computes delta and projection [CA-02]', () => {
    expect(monthTrend(150, 100, now)).toEqual({
      total: 150,
      previousTotal: 100,
      deltaPercent: 50,
      projectedTotal: 450,
    });
    expect(percentDelta(10, 0)).toBe(100);
    expect(percentDelta(0, 0)).toBe(0);
    expect(percentDelta(250, 180)).toBe(38.9);
  });
});
