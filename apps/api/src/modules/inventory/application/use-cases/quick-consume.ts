import { Quantity } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';
import type { ProductView } from '../ports/product-catalog.js';
import type { QuickStockOut } from '../quick-stock-out.js';

export class QuickConsume {
  constructor(private readonly quick: QuickStockOut) {}

  async execute(
    scope: InventoryScope,
    productId: string,
    { quantity, note }: { quantity: number; note?: string | null },
  ): Promise<ProductView> {
    return this.quick.run(
      scope,
      'consume',
      // `ApplyStockChanges` usa a unidade do produto travado.
      {
        kind: 'decrease',
        productId,
        quantity: Quantity.positive(quantity, 'un'),
      },
      note || 'Baixa manual',
    );
  }
}
