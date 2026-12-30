import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DashboardAlertsRefresh } from '../../modules/dashboard/dashboard.collaborators.js';
import type { StockAlerts } from '../../modules/catalog/catalog.collaborators.js';
import {
  EventConsumers,
  type EventConsumer,
} from '../../shared/outbox/event-consumers.js';
import type { IntegrationEvent } from '../../shared/outbox/events.js';
import { evaluateLegacyStockAlerts } from '../legacy-app.js';

/** Transitório até o módulo `notifications` (Etapa 6). */
@Injectable()
export class CompatStockAlerts
  implements StockAlerts, DashboardAlertsRefresh, EventConsumer, OnModuleInit
{
  readonly name = 'notifications.refresh-alerts';
  readonly types = ['IntakeConfirmed', 'StockOutConfirmed'] as const;

  constructor(private readonly consumers: EventConsumers) {}

  onModuleInit(): void {
    this.consumers.register(this);
  }

  handle(event: IntegrationEvent): Promise<void> {
    return this.evaluate(event.userId);
  }

  evaluate(userId: string): Promise<void> {
    return evaluateLegacyStockAlerts(userId);
  }
}
