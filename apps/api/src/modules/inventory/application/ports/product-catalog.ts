import type { ProductCategory, StockUnit } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';

export interface CatalogProduct {
  readonly id: string;
  readonly name: string;
  readonly unit: StockUnit;
  readonly category: ProductCategory;
}

/** Consulta de produtos, sempre restrita ao escopo. */
export interface ProductCatalog {
  /** Produtos fora do escopo ficam de fora do resultado. */
  findMany(
    scope: InventoryScope,
    ids: readonly string[],
  ): Promise<CatalogProduct[]>;
  /** Nomes de produtos conhecidos, para orientar a leitura. */
  hints(scope: InventoryScope): Promise<string[]>;
}
export const PRODUCT_CATALOG = Symbol('PRODUCT_CATALOG');
