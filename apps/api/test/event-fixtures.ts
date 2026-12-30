import { randomUUID } from 'node:crypto';
import type {
  IntakeConfirmedEvent,
  StockOutConfirmedEvent,
} from '../src/shared/outbox/events.js';

export const intakeEvent = (
  userId: string = randomUUID(),
  overrides: Partial<IntakeConfirmedEvent> = {},
): IntakeConfirmedEvent => ({
  type: 'IntakeConfirmed',
  userId,
  householdId: null,
  occurredAt: new Date().toISOString(),
  intakeId: randomUUID(),
  storeName: 'Mercado',
  purchasedAt: new Date().toISOString(),
  purchaseId: randomUUID(),
  items: [
    {
      productId: null,
      name: 'Arroz',
      quantity: 2,
      unit: 'kg',
      category: 'grocery',
      unitPriceCents: 450,
      totalCents: 900,
    },
  ],
  ...overrides,
});

export const stockOutEvent = (
  userId: string = randomUUID(),
  overrides: Partial<StockOutConfirmedEvent> = {},
): StockOutConfirmedEvent => ({
  type: 'StockOutConfirmed',
  userId,
  householdId: null,
  occurredAt: new Date().toISOString(),
  stockOutId: null,
  items: [
    { productId: randomUUID(), name: 'Segredo', quantity: 1, unit: 'un' },
  ],
  ...overrides,
});
