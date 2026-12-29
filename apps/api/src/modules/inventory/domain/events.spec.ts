import { describe, expect, it } from 'vitest';
import { purchaseOf } from './events.js';
import { Intake } from './intake.js';
import { Money } from './money.js';
import { Quantity } from './quantity.js';

const now = new Date('2026-12-29T12:00:00Z');
const confirm = (price: number | null) =>
  Intake.draft({
    userId: 'u',
    source: 'manual',
    storeName: 'Mercado',
    now,
    items: [
      {
        name: 'Leite',
        quantity: Quantity.of(2, 'un'),
        unitPrice: price === null ? null : Money.of(price),
      },
      { name: 'Pão', quantity: Quantity.of(1, 'un') },
      {
        name: 'Fora',
        quantity: Quantity.of(1, 'un'),
        unitPrice: Money.of(50),
        excluded: true,
      },
    ],
  }).confirm({ now, householdId: null, resolvedProductIds: ['p1', 'p2'] });

describe('purchaseOf', () => {
  it('keeps only priced items [CA-03]', () => {
    const purchase = purchaseOf(confirm(4.5));
    expect(purchase?.total.amount).toBe(9);
    expect(purchase?.storeName).toBe('Mercado');
    expect(purchase?.lines).toMatchObject([{ productId: 'p1', name: 'Leite' }]);
  });

  it('is absent without prices [CA-03]', () => {
    expect(purchaseOf(confirm(null))).toBeNull();
  });
});
