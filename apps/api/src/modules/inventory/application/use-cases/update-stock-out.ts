import type { InventoryScope } from '../../domain/scope.js';
import type { StockOut, StockOutItemInput } from '../../domain/stock-out.js';
import type { Clock } from '../ports/clock.js';
import type { StockLedger } from '../ports/stock-ledger.js';
import type { StockOutRepository } from '../ports/stock-out-repository.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';
import {
  foundStockOut,
  linkedIds,
  ownItems,
  requireBalances,
} from '../stock-out-drafts.js';

export class UpdateStockOut {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly stockOuts: StockOutRepository,
    private readonly ledger: StockLedger,
    private readonly clock: Clock,
  ) {}

  execute(
    scope: InventoryScope,
    id: string,
    items: readonly StockOutItemInput[],
  ): Promise<StockOut> {
    return this.uow.run(async () => {
      const stockOut = foundStockOut(
        await this.stockOuts.lock(scope.userId, id),
      );
      stockOut.assertDraft('edit');
      const balances = await requireBalances(
        this.ledger,
        scope,
        linkedIds(items),
      );
      stockOut.edit(ownItems(stockOut, items), balances, this.clock.now());
      return this.stockOuts.save(stockOut);
    });
  }
}
