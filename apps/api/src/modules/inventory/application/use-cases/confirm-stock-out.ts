import type { InventoryScope } from '../../domain/scope.js';
import type {
  StockOut,
  StockOutItemInput,
  StockOutSource,
} from '../../domain/stock-out.js';
import {
  viewsInOrder,
  type ConfirmationOptions,
  type Confirmer,
} from '../confirmation.js';
import type { Clock } from '../ports/clock.js';
import type { EventPublisher } from '../ports/event-publisher.js';
import type { Guarded } from '../ports/idempotency-guard.js';
import type { InventoryLogger } from '../ports/inventory-logger.js';
import type { ProductCatalog, ProductView } from '../ports/product-catalog.js';
import type { StockLedger } from '../ports/stock-ledger.js';
import type { StockOutRepository } from '../ports/stock-out-repository.js';
import { foundStockOut, linkedIds, ownItems } from '../stock-out-drafts.js';
import type { ApplyStockChanges } from './apply-stock-changes.js';

const NOTES: Record<StockOutSource, string> = {
  natural_language: 'Baixa por texto',
  chat: 'Baixa pelo assistente',
  manual: 'Baixa manual',
  nudge: 'Baixa por lembrete',
};

export interface ConfirmedStockOut {
  readonly stockOut: StockOut;
  readonly products: ProductView[];
}

export class ConfirmStockOut {
  constructor(
    private readonly confirmer: Confirmer,
    private readonly stockOuts: StockOutRepository,
    private readonly ledger: StockLedger,
    private readonly apply: ApplyStockChanges,
    private readonly catalog: ProductCatalog,
    private readonly events: EventPublisher,
    private readonly clock: Clock,
    private readonly logger: InventoryLogger,
  ) {}

  execute<T extends object>(
    scope: InventoryScope,
    id: string,
    items: readonly StockOutItemInput[],
    options: ConfirmationOptions<ConfirmedStockOut, T>,
  ): Promise<Guarded<T>> {
    return this.confirmer.run(
      scope,
      options,
      () => this.confirm(scope, id, items),
      ({ stockOut, products }) =>
        this.logger.stockOutConfirmed({
          stockOutId: stockOut.id,
          userId: scope.userId,
          itemCount: products.length,
        }),
    );
  }

  private async confirm(
    scope: InventoryScope,
    id: string,
    items: readonly StockOutItemInput[],
  ): Promise<ConfirmedStockOut> {
    const stockOut = foundStockOut(await this.stockOuts.lock(scope.userId, id));
    stockOut.assertDraft('confirm');
    const balances = await this.ledger.lock(scope, linkedIds(items));
    const stored = new Set(linkedIds(stockOut.items));
    // Um item excluído não pode apontar para um produto alheio ou inexistente.
    const reviewed = ownItems(stockOut, items).map((item) =>
      item.excluded &&
      item.productId &&
      !balances.has(item.productId) &&
      !stored.has(item.productId)
        ? { ...item, productId: null }
        : item,
    );
    const { event, changes } = stockOut.confirm({
      items: reviewed,
      balances,
      householdId: scope.householdId,
      now: this.clock.now(),
    });
    const saved = await this.stockOuts.save(stockOut);
    await this.apply.record(scope, changes, {
      origin: 'stock_out',
      note: NOTES[saved.snapshot().source],
      stockOutId: saved.id,
    });
    await this.events.stockOutConfirmed(event);
    return {
      stockOut: saved,
      products: await viewsInOrder(
        this.catalog,
        scope,
        event.items.map((item) => item.productId),
      ),
    };
  }
}
