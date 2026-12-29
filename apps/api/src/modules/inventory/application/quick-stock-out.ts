import { StockProductNotFoundError } from '../domain/errors.js';
import type { InventoryScope } from '../domain/scope.js';
import type { InventoryLogger } from './ports/inventory-logger.js';
import type { ProductCatalog, ProductView } from './ports/product-catalog.js';
import type { StockAlerts } from './ports/stock-alerts.js';
import type { UnitOfWork } from './ports/unit-of-work.js';
import type {
  ApplyStockChanges,
  StockOperation,
} from './use-cases/apply-stock-changes.js';

/** Reavalia alertas depois do commit, sem atrasar nem derrubar a resposta. */
export function refreshAlerts(
  alerts: StockAlerts,
  logger: InventoryLogger,
  userId: string,
): void {
  Promise.resolve()
    .then(() => alerts.evaluate(userId))
    .catch((error: unknown) => {
      logger.alertsFailed({
        userId,
        reason: error instanceof Error ? error.name : 'unknown',
      });
    });
}

/** Saída direta de um produto, mantida durante a migração (ADR-0026). */
export class QuickStockOut {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly apply: ApplyStockChanges,
    private readonly catalog: ProductCatalog,
    private readonly alerts: StockAlerts,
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
      await this.apply.execute(scope, [operation], { origin, note });
      const [view] = await this.catalog.views(scope, [productId]);
      if (!view) throw new StockProductNotFoundError(productId);
      return view;
    });
    this.logger.quickStockOut({
      kind,
      productId: product.id,
      userId: scope.userId,
    });
    refreshAlerts(this.alerts, this.logger, scope.userId);
    return product;
  }
}
