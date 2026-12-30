import type { StockSnapshot } from '../../domain/alerts.js';

export interface StockSource {
  /** Estoque do escopo atual da pessoa. */
  load(userId: string): Promise<StockSnapshot>;
  /** Membros do escopo atual; vazio se a pessoa saiu da casa informada. */
  members(userId: string, householdId: string | null): Promise<string[]>;
}
export const STOCK_SOURCE = Symbol('STOCK_SOURCE');
