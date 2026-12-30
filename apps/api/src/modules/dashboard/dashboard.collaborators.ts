/** Reavalia os alertas antes da leitura (ADR-0030). Pertence a `notifications`. */
export interface DashboardAlertsRefresh {
  evaluate(userId: string): Promise<void>;
}
export const DASHBOARD_ALERTS_REFRESH = Symbol('DASHBOARD_ALERTS_REFRESH');
