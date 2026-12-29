import type { InventoryScope } from '../../domain/scope.js';
import type { ProductView } from '../ports/product-catalog.js';
import type { QuickStockOut } from '../quick-stock-out.js';

export class QuickMarkOut {
  constructor(private readonly quick: QuickStockOut) {}

  execute(scope: InventoryScope, productId: string): Promise<ProductView> {
    return this.quick.run(
      scope,
      'mark_out',
      { kind: 'empty', productId },
      'Marcado como acabou',
    );
  }
}
