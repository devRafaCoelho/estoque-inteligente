/** Reavalia os alertas de estoque de uma pessoa. */
export interface StockAlerts {
  evaluate(userId: string): Promise<void>;
}
export const STOCK_ALERTS = Symbol('INVENTORY_STOCK_ALERTS');
