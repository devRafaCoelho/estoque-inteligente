import type { DashboardAlertsRefresh } from '../../../dashboard/dashboard.collaborators.js';
import type { EvaluateAlerts } from '../../application/use-cases/evaluate-alerts.js';

/** Serviço público do módulo. Falhas chegam ao chamador. */
export class NotificationsFacade implements DashboardAlertsRefresh {
  constructor(private readonly alerts: EvaluateAlerts) {}

  async evaluate(userId: string): Promise<void> {
    await this.alerts.execute(userId);
  }
}
