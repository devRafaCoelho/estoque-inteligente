import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import type { EventLogger } from '../../shared/logging/logger.js';
import {
  EventConsumers,
  type EventConsumer,
} from '../../shared/outbox/event-consumers.js';
import type { IntakeConfirmedEvent } from '../../shared/outbox/events.js';
import {
  PurchaseRepository,
  type NewPurchaseLine,
} from './purchase.repository.js';

/** Cria o gasto de uma entrada confirmada. */
@Injectable()
export class PurchaseConsumer
  implements EventConsumer<'IntakeConfirmed'>, OnModuleInit
{
  readonly name = 'finance.record-purchase';
  readonly types = ['IntakeConfirmed'] as const;

  constructor(
    @Inject(EventConsumers)
    private readonly consumers: Pick<EventConsumers, 'register'>,
    @Inject(PurchaseRepository)
    private readonly purchases: Pick<PurchaseRepository, 'createOnce'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  onModuleInit(): void {
    this.consumers.register(this);
  }

  async handle(event: IntakeConfirmedEvent): Promise<void> {
    const lines = event.items.flatMap((item): NewPurchaseLine[] =>
      item.unitPriceCents === null || item.totalCents === null
        ? []
        : [
            {
              ...item,
              unitPriceCents: item.unitPriceCents,
              totalCents: item.totalCents,
            },
          ],
    );
    if (!event.purchaseId || !lines.length) return;
    const created = await this.purchases.createOnce({
      id: event.purchaseId,
      userId: event.userId,
      intakeId: event.intakeId,
      storeName: event.storeName,
      purchasedAt: event.purchasedAt,
      totalCents: lines.reduce((sum, l) => sum + l.totalCents, 0),
      lines,
    });
    if (created) {
      this.logger.info(
        {
          event: 'finance.purchase_recorded',
          purchaseId: event.purchaseId,
          intakeId: event.intakeId,
          userId: event.userId,
          lineCount: lines.length,
        },
        'finance.purchase_recorded',
      );
    }
  }
}
