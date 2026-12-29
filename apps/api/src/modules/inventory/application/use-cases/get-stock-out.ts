import type { InventoryScope } from '../../domain/scope.js';
import type { StockOut } from '../../domain/stock-out.js';
import type { StockOutRepository } from '../ports/stock-out-repository.js';
import { foundStockOut } from '../stock-out-drafts.js';

export class GetStockOut {
  constructor(private readonly stockOuts: StockOutRepository) {}

  async execute(scope: InventoryScope, id: string): Promise<StockOut> {
    return foundStockOut(await this.stockOuts.find(scope.userId, id));
  }
}
