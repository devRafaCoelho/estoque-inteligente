import { describe, expect, it } from 'vitest';
import {
  IdempotencyKeySchema,
  IntakeConfirmRequestSchema,
  IntakeConfirmResponseSchema,
  StockOutConfirmRequestSchema,
} from './index.js';

const item = { name: 'Leite', quantity: 2, unit: 'un' };
const intake = (extra: object) =>
  IntakeConfirmRequestSchema.safeParse({ items: [item], ...extra }).success;

describe('confirmation contracts', () => {
  it('accepts ISO dates and date-times [CA-01]', () => {
    for (const purchasedAt of [
      '2026-12-29',
      '2026-12-29T10:00:00Z',
      '2026-12-29T10:00:00.000-03:00',
      null,
      undefined,
    ]) {
      expect(intake({ purchasedAt })).toBe(true);
    }
    for (const purchasedAt of ['ontem', '2026-13-40', '']) {
      expect(intake({ purchasedAt })).toBe(false);
    }
    expect(
      intake({ storeName: '', items: [{ ...item, unitPrice: 4.5 }] }),
    ).toBe(true);
    expect(intake({ items: [] })).toBe(false);
  });

  it('accepts the stock-out body and a null purchase [CA-03]', () => {
    const body = StockOutConfirmRequestSchema.parse({
      items: [{ ...item, allowZero: true }],
    });
    expect(body.items[0]?.allowZero).toBe(true);
    expect(IntakeConfirmResponseSchema.shape.purchase.parse(null)).toBeNull();
  });

  it('bounds the idempotency key [CA-10]', () => {
    const ok = (key: string) => IdempotencyKeySchema.safeParse(key).success;
    expect(ok('a')).toBe(true);
    expect(ok('k'.repeat(255))).toBe(true);
    for (const key of ['', 'k'.repeat(256), 'a b', 'chave-é']) {
      expect(ok(key)).toBe(false);
    }
  });
});
