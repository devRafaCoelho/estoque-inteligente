import { describe, expect, it } from 'vitest';
import {
  ProductConsumeRequestSchema,
  StockOutCreateRequestSchema,
  StockOutUpdateRequestSchema,
} from './stock-out.js';

const id = '3f1c2b8e-5d4a-4c6b-9e7f-1a2b3c4d5e6f';
const item = { name: 'Leite', quantity: 2, unit: 'un' };

describe('stock-out contracts', () => {
  it('accepts the bodies sent by the legacy web [CA-07] [CA-14]', () => {
    const body = {
      items: [
        {
          ...item,
          id,
          productId: id,
          excluded: false,
          allowZero: true,
          confidence: null,
          matchedExisting: true,
          availableQty: 1,
          warning: 'exceeds_stock',
          sortOrder: 0,
        },
      ],
    };
    expect(StockOutUpdateRequestSchema.parse(body)).toEqual(body);
    expect(
      ProductConsumeRequestSchema.parse({ quantity: 2, note: null }),
    ).toEqual({ quantity: 2, note: null });
  });

  it('defaults the source and limits drafts [CA-04] [CA-13]', () => {
    const items = [{ productId: id }];
    expect(StockOutCreateRequestSchema.parse({ items }).source).toBe('manual');
    const ok = (body: object) =>
      StockOutCreateRequestSchema.safeParse(body).success;
    expect(ok({ source: 'chat', items })).toBe(false);
    expect(ok({ items: Array(201).fill(items[0]) })).toBe(false);
    expect(
      StockOutUpdateRequestSchema.safeParse({ items: Array(201).fill(item) })
        .success,
    ).toBe(false);
  });

  it('limits the shortcut note [CA-09]', () => {
    expect(
      ProductConsumeRequestSchema.safeParse({
        quantity: 1,
        note: 'x'.repeat(1001),
      }).success,
    ).toBe(false);
  });
});
