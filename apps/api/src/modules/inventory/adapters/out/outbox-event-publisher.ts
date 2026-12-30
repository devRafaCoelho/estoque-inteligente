import { randomUUID } from 'node:crypto';
import type { Outbox } from '../../../../shared/outbox/outbox.js';
import type { EventPublisher } from '../../application/ports/event-publisher.js';
import {
  purchaseOf,
  type IntakeConfirmed,
  type StockOutConfirmed,
} from '../../domain/events.js';

const originOf = (event: IntakeConfirmed | StockOutConfirmed) => ({
  userId: event.userId,
  householdId: event.householdId,
  occurredAt: event.occurredAt.toISOString(),
});

/** Traduz os eventos do domínio para o formato público do outbox. */
export class OutboxEventPublisher implements EventPublisher {
  constructor(private readonly outbox: Pick<Outbox, 'add'>) {}

  async intakeConfirmed(event: IntakeConfirmed): Promise<string | null> {
    const purchaseId = purchaseOf(event) ? randomUUID() : null;
    await this.outbox.add({
      type: 'IntakeConfirmed',
      ...originOf(event),
      intakeId: event.intakeId,
      storeName: event.storeName,
      purchasedAt: event.purchasedAt.toISOString(),
      purchaseId,
      items: event.items.map((item) => ({
        productId: item.productId,
        name: item.name,
        quantity: item.quantity.value,
        unit: item.quantity.unit,
        category: item.category,
        unitPriceCents: item.unitPrice?.cents ?? null,
        totalCents: item.total?.cents ?? null,
      })),
    });
    return purchaseId;
  }

  async stockOutConfirmed(event: StockOutConfirmed): Promise<void> {
    await this.outbox.add({
      type: 'StockOutConfirmed',
      ...originOf(event),
      stockOutId: event.stockOutId,
      items: event.items.map((item) => ({
        productId: item.productId,
        name: item.name,
        quantity: item.quantity.value,
        unit: item.quantity.unit,
      })),
    });
  }
}
