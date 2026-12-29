import type { InventoryScope } from '../../domain/scope.js';
import type { CatalogProduct } from './product-catalog.js';

export interface ProductMatcher {
  /** Um produto (ou `null`) para cada nome, na mesma ordem. */
  match(
    scope: InventoryScope,
    names: readonly string[],
  ): Promise<(CatalogProduct | null)[]>;
}
export const PRODUCT_MATCHER = Symbol('PRODUCT_MATCHER');
