import type { ProductMovement, StockUnit } from '@estoque/contracts';
import type { HouseholdScope } from '../../../../shared/household-scope/household-scope.js';
import type { ProductStock } from '../../../catalog/catalog.collaborators.js';
import type { ApplyStockChanges } from '../../application/use-cases/apply-stock-changes.js';
import type { ListStockHistory } from '../../application/use-cases/list-stock-history.js';
import { StockProductNotFoundError } from '../../domain/errors.js';
import { Quantity } from '../../domain/quantity.js';

/** Saldo e histórico que o catálogo usa (ADR-0023). */
export class ProductStockAdapter implements ProductStock {
  constructor(
    private readonly apply: ApplyStockChanges,
    private readonly history: ListStockHistory,
  ) {}

  async recordInitial(
    scope: HouseholdScope,
    product: { id: string; unit: StockUnit },
    quantity: number,
  ): Promise<void> {
    const initial = Quantity.of(quantity, product.unit);
    if (initial.isZero) return;
    await this.apply.execute(
      scope,
      [{ kind: 'increase', productId: product.id, quantity: initial }],
      { origin: 'initial', note: 'Cadastro inicial' },
    );
  }

  async correct(
    scope: HouseholdScope,
    productId: string,
    quantity: number,
  ): Promise<void> {
    try {
      await this.apply.execute(
        scope,
        // O caso de uso aplica o valor na unidade do produto travado.
        [{ kind: 'correct', productId, quantity: Quantity.of(quantity, 'un') }],
        { origin: 'correction' },
      );
    } catch (error) {
      // O catálogo responde 404 ao não encontrar o produto em seguida.
      if (!(error instanceof StockProductNotFoundError)) throw error;
    }
  }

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
