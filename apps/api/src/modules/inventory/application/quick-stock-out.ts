import { StockProductNotFoundError } from '../domain/errors.js';
import type { InventoryScope } from '../domain/scope.js';
import type { Clock } from './ports/clock.js';
import type { EventPublisher } from './ports/event-publisher.js';
import type { InventoryLogger } from './ports/inventory-logger.js';
import type { ProductCatalog, ProductView } from './ports/product-catalog.js';
import type { UnitOfWork } from './ports/unit-of-work.js';
import type {
  ApplyStockChanges,
  StockOperation,
} from './use-cases/apply-stock-changes.js';

/** Saída direta de um produto, mantida durante a migração (ADR-0026). */
export class QuickStockOut {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly apply: ApplyStockChanges,
    private readonly catalog: ProductCatalog,
    private readonly events: EventPublisher,
    private readonly clock: Clock,
    private readonly logger: InventoryLogger,
  ) {}

  async run(
    scope: InventoryScope,
    kind: 'consume' | 'mark_out',
    operation: StockOperation,
    note: string,
  ): Promise<ProductView> {
    const { productId } = operation;
    const origin = kind === 'consume' ? 'quick_consume' : 'quick_mark_out';
    const product = await this.uow.run(async () => {
      const [change] = await this.apply.execute(scope, [operation], {
        origin,
        note,
      });
      const [view] = await this.catalog.views(scope, [productId]);
      if (!view) throw new StockProductNotFoundError(productId);
      if (change?.movement) {
        await this.events.stockOutConfirmed({
          type: 'StockOutConfirmed',
          stockOutId: null,
          userId: scope.userId,
          householdId: scope.householdId,
          occurredAt: this.clock.now(),
          items: [
            {
              itemId: null,
              productId: view.id,
              name: view.name,
              quantity: change.movement.quantity,
            },
          ],
        });
      }
      return view;
    });
    this.logger.quickStockOut({
      kind,
      productId: product.id,
      userId: scope.userId,
    });
    return product;
  }
}
