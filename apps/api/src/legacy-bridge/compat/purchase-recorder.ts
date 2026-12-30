import { Injectable, type OnModuleInit } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import {
  EventConsumers,
  type EventConsumer,
} from '../../shared/outbox/event-consumers.js';
import type { IntakeConfirmedEvent } from '../../shared/outbox/events.js';

const decimal = (cents: number) => (cents / 100).toFixed(2);

/** Transitório até o módulo `finance` (ADR-0028). */
@Injectable()
export class CompatPurchaseRecorder
  implements EventConsumer<'IntakeConfirmed'>, OnModuleInit
{
  readonly name = 'finance.record-purchase';
  readonly types = ['IntakeConfirmed'] as const;

  constructor(
    private readonly db: TransactionRunner,
    private readonly consumers: EventConsumers,
  ) {}

  onModuleInit(): void {
    this.consumers.register(this);
  }

  async handle(event: IntakeConfirmedEvent): Promise<void> {
    if (!event.purchaseId) return;
    const lines = event.items.flatMap(({ unitPriceCents, totalCents, ...i }) =>
      unitPriceCents === null || totalCents === null
        ? []
        : [{ ...i, unitPriceCents, totalCents }],
    );
    if (!lines.length) return;
    const client = this.db.client;
    // Produto e entrada podem ter sido apagados antes da entrega.
    const ids = lines.flatMap((l) => (l.productId ? [l.productId] : []));
    const known = new Set(
      (
        await client.product.findMany({
          where: { id: { in: ids } },
          select: { id: true },
        })
      ).map((p) => p.id),
    );
    const intake = await client.stockIntake.findUnique({
      where: { id: event.intakeId },
      select: { id: true },
    });
    const { count } = await client.purchase.createMany({
      data: [
        {
          id: event.purchaseId,
          userId: event.userId,
          intakeId: intake?.id ?? null,
          storeName: event.storeName,
          purchasedAt: new Date(event.purchasedAt),
          totalAmount: decimal(lines.reduce((s, l) => s + l.totalCents, 0)),
        },
      ],
      skipDuplicates: true,
    });
    if (!count) return;
    await client.purchaseItem.createMany({
      data: lines.map((line) => ({
        purchaseId: event.purchaseId as string,
        productId:
          line.productId && known.has(line.productId) ? line.productId : null,
        name: line.name,
        quantity: line.quantity,
        unit: line.unit,
        unitPrice: decimal(line.unitPriceCents),
        lineTotal: decimal(line.totalCents),
        category: line.category,
      })),
    });
  }
}
