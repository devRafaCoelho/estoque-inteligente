import type { InventoryScope } from '../../domain/scope.js';
import type { StockLedger, StoredMovement } from '../ports/stock-ledger.js';

const HISTORY_LIMIT = 50;

export class ListStockHistory {
  constructor(private readonly ledger: StockLedger) {}

  execute(scope: InventoryScope, productId: string): Promise<StoredMovement[]> {
    return this.ledger.recentMovements(scope, productId, HISTORY_LIMIT);
  }
}
