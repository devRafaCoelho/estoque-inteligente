import type { OnModuleInit } from '@nestjs/common';
import type {
  EventConsumer,
  EventConsumers,
} from '../../../../shared/outbox/event-consumers.js';
import type { IntegrationEvent } from '../../../../shared/outbox/events.js';
import type { EvaluateAlerts } from '../../application/use-cases/evaluate-alerts.js';

/** Reavalia os alertas de toda a casa depois de mudanças no estoque. */
export class AlertsConsumer implements EventConsumer, OnModuleInit {
  readonly name = 'notifications.refresh-alerts';
  readonly types = [
    'IntakeConfirmed',
    'StockOutConfirmed',
    'CatalogChanged',
  ] as const;

  constructor(
    private readonly consumers: EventConsumers,
    private readonly alerts: EvaluateAlerts,
  ) {}

  onModuleInit(): void {
    this.consumers.register(this);
  }

  handle(event: IntegrationEvent): Promise<void> {
    return this.alerts.executeForHousehold(event.userId, event.householdId);
  }
}
