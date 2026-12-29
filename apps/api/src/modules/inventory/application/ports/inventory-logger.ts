import type { IntakeSource } from '../../domain/intake.js';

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
  nfLogFailed(event: { stateCode: string }): void;
}
export const INVENTORY_LOGGER = Symbol('INVENTORY_LOGGER');
