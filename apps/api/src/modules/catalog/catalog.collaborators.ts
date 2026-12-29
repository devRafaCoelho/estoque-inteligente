import type { ProductMovement, StockUnit } from '@estoque/contracts';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';

// Interfaces para outros contextos (ADR-0022).

/** Saldo e histórico do produto. Pertence a `inventory` (ADR-0023). */
export interface ProductStock {
  /** Grava o saldo inicial e a movimentação de entrada. */
  recordInitial(
    scope: HouseholdScope,
    product: { id: string; unit: StockUnit },
    quantity: number,
  ): Promise<void>;
  /** Corrige o saldo apenas se o valor for diferente do atual. */
  correct(
    scope: HouseholdScope,
    productId: string,
    quantity: number,
  ): Promise<void>;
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

/** Reavalia os alertas de estoque. Pertence a `notifications`. */
export interface StockAlerts {
  evaluate(userId: string): Promise<void>;
}
export const STOCK_ALERTS = Symbol('STOCK_ALERTS');
