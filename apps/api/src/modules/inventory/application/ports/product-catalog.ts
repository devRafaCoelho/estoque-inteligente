import type { ProductCategory, StockUnit } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';

export interface CatalogProduct {
  readonly id: string;
  readonly name: string;
  readonly unit: StockUnit;
  readonly category: ProductCategory;
}

/** Representação do produto calculada pelo catálogo. */
export interface ProductView {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly quantity: number;
  readonly unit: string;
  readonly minQuantity: number;
  readonly stockStatus: 'ok' | 'low' | 'out';
  readonly avgUnitPrice: number | null;
  readonly lastPurchasedAt: string | null;
  readonly lastConsumedAt: string | null;
  readonly avgWeeklyUsage: number | null;
  readonly repurchaseDays: number | null;
  readonly active: boolean;
}

/** Consulta de produtos, sempre restrita ao escopo. */
export interface ProductCatalog {
  /** Produtos fora do escopo ficam de fora do resultado. */
  findMany(
    scope: InventoryScope,
    ids: readonly string[],
  ): Promise<CatalogProduct[]>;
  /** Representações completas, sem ordem garantida. */
  views(scope: InventoryScope, ids: readonly string[]): Promise<ProductView[]>;
  /** Nomes de produtos conhecidos, para orientar a leitura. */
  hints(scope: InventoryScope): Promise<string[]>;
}
export const PRODUCT_CATALOG = Symbol('PRODUCT_CATALOG');
