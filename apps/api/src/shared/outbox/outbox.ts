import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner } from '../database/transaction-runner.js';
import { currentTraceParent, outsideTrace } from '../telemetry/tracing.js';
import { IntegrationEventSchema, type IntegrationEvent } from './events.js';

/** Grava eventos junto com a escrita que os originou (ADR-0010). */
@Injectable()
export class Outbox {
  private listener: () => void = () => {};
  private readonly notify = () => outsideTrace(() => this.listener());

  constructor(
    @Inject(TransactionRunner) private readonly db: TransactionRunner,
  ) {}

  /** Quem deve ser avisado depois do commit de um evento. */
  onCommitted(listener: () => void): void {
    this.listener = listener;
  }

  async add(event: IntegrationEvent): Promise<string> {
    if (!this.db.inTransaction) {
      throw new Error('Eventos do outbox exigem uma transação.');
    }
    const payload = IntegrationEventSchema.parse(event);
    const { id } = await this.db.client.outboxEvent.create({
      data: {
        type: payload.type,
        userId: payload.userId,
        payload,
        occurredAt: new Date(payload.occurredAt),
        traceParent: currentTraceParent(),
      },
      select: { id: true },
    });
    this.db.afterCommit(this.notify);
    return id;
  }

  /** Os pendentes ficam: podem carregar efeitos de uma casa. */
  async deleteProcessed(userId: string): Promise<void> {
    await this.db.client.outboxEvent.deleteMany({
      where: { userId, processedAt: { not: null } },
    });
  }
}
