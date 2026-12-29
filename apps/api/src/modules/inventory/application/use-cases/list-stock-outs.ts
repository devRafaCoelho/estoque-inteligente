import type { InventoryScope } from '../../domain/scope.js';
import { draftStatus } from '../intake-drafts.js';
import type {
  StockOutPage,
  StockOutRepository,
} from '../ports/stock-out-repository.js';

export class ListStockOuts {
  constructor(private readonly stockOuts: StockOutRepository) {}

  async execute(
    scope: InventoryScope,
    query: { status?: string; limit: number; cursor?: string },
  ): Promise<StockOutPage> {
    return this.stockOuts.list(scope.userId, {
      ...query,
      status: draftStatus(query.status),
    });
  }
}
