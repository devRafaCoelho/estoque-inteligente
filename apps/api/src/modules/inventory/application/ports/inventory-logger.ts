import type { IntakeSource } from '../../domain/intake.js';
import type { StockOutSource } from '../../domain/stock-out.js';

/** Eventos do estoque. Só códigos e contagens: nunca o conteúdo enviado. */
export interface InventoryLogger {
  intakeDrafted(event: {
    source: IntakeSource;
    parser: string;
    itemCount: number;
    matchedCount: number;
  }): void;
  parseFallback(event: { reason: string }): void;
  receiptFailed(event: { code: string }): void;
  nfCollected(event: {
    stateCode: string;
    success: boolean;
    code: string | null;
  }): void;
  stockOutDrafted(event: {
    source: StockOutSource;
    parser: string;
    itemCount: number;
    discardedCount: number;
  }): void;
  quickStockOut(event: {
    kind: 'consume' | 'mark_out';
    productId: string;
    userId: string;
  }): void;
  alertsFailed(event: { userId: string; reason: string }): void;
  stockOutConfirmed(event: {
    stockOutId: string;
    userId: string;
    itemCount: number;
  }): void;
  intakeConfirmed(event: {
    intakeId: string;
    userId: string;
    itemCount: number;
    purchaseId: string | null;
  }): void;
  nfLogFailed(event: { stateCode: string }): void;
}
export const INVENTORY_LOGGER = Symbol('INVENTORY_LOGGER');
