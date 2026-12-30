import type { ProductMovement } from '@estoque/contracts';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';

// Interfaces para outros contextos (ADR-0022).

/** Histórico do produto. Pertence a `inventory`. */
export interface ProductStock {
  recentMovements(
    scope: HouseholdScope,
    productId: string,
  ): Promise<ProductMovement[]>;
}
export const PRODUCT_STOCK = Symbol('PRODUCT_STOCK');

/** Retira o produto das listas de compras. Pertence a `shopping`. */
export interface ProductListCleanup {
  removeProduct(productId: string): Promise<void>;
}
export const PRODUCT_LIST_CLEANUP = Symbol('PRODUCT_LIST_CLEANUP');
