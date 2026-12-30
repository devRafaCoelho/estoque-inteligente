import {
  StockUnitSchema,
  type Product,
  type ShoppingSpendEstimate,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import type { HouseholdScope } from '../../shared/household-scope/household-scope.js';
import { CatalogDirectoryService } from '../catalog/catalog-directory.service.js';
import type { ListItem } from './list-items.js';
import { productNotFound } from './shopping.errors.js';
import { estimateSpend } from './spend-estimate.js';
import type { StockProduct } from './suggestions/suggestion-rule.js';

const toStock = (p: Product): StockProduct => ({
  id: p.id,
  name: p.name,
  quantity: p.quantity,
  minQuantity: p.minQuantity,
  unit: StockUnitSchema.parse(p.unit),
  stockStatus: p.stockStatus,
  avgUnitPrice: p.avgUnitPrice,
});

/** Produtos do catálogo vistos pela lista. */
@Injectable()
export class ShoppingProducts {
  constructor(
    @Inject(CatalogDirectoryService)
    private readonly catalog: Pick<
      CatalogDirectoryService,
      'listActive' | 'findManyByIds' | 'findById'
    >,
  ) {}

  async active(scope: HouseholdScope): Promise<StockProduct[]> {
    return (await this.catalog.listActive(scope)).map(toStock);
  }

  async activeByIds(
    scope: HouseholdScope,
    ids: readonly string[],
  ): Promise<StockProduct[]> {
    const found = await this.catalog.findManyByIds(scope, [...new Set(ids)]);
    return found.filter((p) => p.active).map(toStock);
  }

  /** Id normalizado de um produto do escopo. */
  async require(scope: HouseholdScope, id: string): Promise<string> {
    const product = await this.catalog.findById(scope, id);
    if (!product) throw productNotFound();
    return product.id;
  }

  async estimate(
    scope: HouseholdScope,
    items: readonly ListItem[],
  ): Promise<ShoppingSpendEstimate> {
    const ids = items.flatMap((i) =>
      !i.checked && i.productId ? [i.productId] : [],
    );
    const products = ids.length ? await this.activeByIds(scope, ids) : [];
    return estimateSpend(
      items,
      new Map(products.map((p) => [p.id, p.avgUnitPrice])),
    );
  }
}
