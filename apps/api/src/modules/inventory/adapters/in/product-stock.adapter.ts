import type { ProductMovement } from '@estoque/contracts';
import type { HouseholdScope } from '../../../../shared/household-scope/household-scope.js';
import type { ProductStock } from '../../../catalog/catalog.collaborators.js';
import type { ListStockHistory } from '../../application/use-cases/list-stock-history.js';

/** Histórico que o catálogo exibe. */
export class ProductStockAdapter implements ProductStock {
  constructor(private readonly history: ListStockHistory) {}

  async recentMovements(
    scope: HouseholdScope,
    productId: string,
  ): Promise<ProductMovement[]> {
    const movements = await this.history.execute(scope, productId);
    return movements.map((m) => ({
      id: m.id,
      type: m.type,
      quantity: m.quantity.value,
      unit: m.quantity.unit,
      quantityBefore: m.before.value,
      quantityAfter: m.after.value,
      note: m.note,
      createdAt: m.createdAt.toISOString(),
    }));
  }
}
