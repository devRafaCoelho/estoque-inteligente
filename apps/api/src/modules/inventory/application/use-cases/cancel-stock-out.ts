import type { InventoryScope } from '../../domain/scope.js';
import type { StockOut } from '../../domain/stock-out.js';
import type { Clock } from '../ports/clock.js';
import type { StockOutRepository } from '../ports/stock-out-repository.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';
import { foundStockOut } from '../stock-out-drafts.js';

export class CancelStockOut {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly stockOuts: StockOutRepository,
    private readonly clock: Clock,
  ) {}

  execute(scope: InventoryScope, id: string): Promise<StockOut> {
    return this.uow.run(async () => {
      const stockOut = foundStockOut(
        await this.stockOuts.lock(scope.userId, id),
      );
      stockOut.cancel(this.clock.now());
      return this.stockOuts.save(stockOut);
    });
  }
}
