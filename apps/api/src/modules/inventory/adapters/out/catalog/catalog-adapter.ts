import type { CatalogDirectoryService } from '../../../../catalog/catalog-directory.service.js';
import type {
  CatalogProduct,
  IntakeProductDetails,
  IntakeProductRequest,
  ProductCatalog,
} from '../../../application/ports/product-catalog.js';
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
  type StockUnit,
} from '../../../domain/quantity.js';
import type { InventoryScope } from '../../../domain/scope.js';

export type CatalogDirectory = Pick<
  CatalogDirectoryService,
  'findManyByIds' | 'listForMatching' | 'findSimilarMany'
>;

const MAX_HINTS = 40;

export const toCatalogProduct = (p: {
  id: string;
  name: string;
  unit: string;
  category: string;
}): CatalogProduct => ({
  id: p.id,
  name: p.name,
  unit: p.unit as StockUnit,
  category:
    PRODUCT_CATEGORIES.find((c): c is ProductCategory => c === p.category) ??
    'other',
});

export class CatalogAdapter implements ProductCatalog {
  constructor(
    private readonly catalog: CatalogDirectory &
      Pick<CatalogDirectoryService, 'prepareIntake' | 'applyIntakeDetails'>,
  ) {}

  async findMany(scope: InventoryScope, ids: readonly string[]) {
    return (await this.catalog.findManyByIds(scope, [...ids])).map(
      toCatalogProduct,
    );
  }

  views(scope: InventoryScope, ids: readonly string[]) {
    return this.catalog.findManyByIds(scope, [...ids]);
  }

  prepareIntake(scope: InventoryScope, items: readonly IntakeProductRequest[]) {
    return this.catalog.prepareIntake(scope, items);
  }

  applyIntakeDetails(
    scope: InventoryScope,
    details: readonly (IntakeProductDetails & { productId: string })[],
  ) {
    return this.catalog.applyIntakeDetails(scope, details);
  }

  async hints(scope: InventoryScope) {
    return (await this.catalog.listForMatching(scope))
      .slice(0, MAX_HINTS)
      .map((p) => p.name);
  }
}
