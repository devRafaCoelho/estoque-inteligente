import type { InventoryScope } from '../../domain/scope.js';
import type { Clock } from '../ports/clock.js';
import type { StockOutRepository } from '../ports/stock-out-repository.js';

export class ClearStockOutDrafts {
  constructor(
    private readonly stockOuts: StockOutRepository,
    private readonly clock: Clock,
  ) {}

  execute(scope: InventoryScope): Promise<number> {
    return this.stockOuts.cancelDrafts(scope.userId, this.clock.now());
  }
}
