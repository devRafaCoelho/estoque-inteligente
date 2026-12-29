import { StockProductNotFoundError } from '../../domain/errors.js';
import { Quantity } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';
import { defaultQuantity, type StockOut } from '../../domain/stock-out.js';
import type { ProductCatalog } from '../ports/product-catalog.js';
import type { StockLedger } from '../ports/stock-ledger.js';
import {
  assertItemCount,
  linkedIds,
  requireBalances,
  type StockOutDrafter,
} from '../stock-out-drafts.js';
import type { EstimateConsumption } from './estimate-consumption.js';

export interface StockOutSelection {
  source: 'manual' | 'nudge';
  items: readonly { productId: string; quantity?: number }[];
}

/** Abre um rascunho a partir de produtos escolhidos. */
export class CreateStockOutDraft {
  constructor(
    private readonly catalog: ProductCatalog,
    private readonly ledger: StockLedger,
    private readonly estimates: EstimateConsumption,
    private readonly drafter: StockOutDrafter,
  ) {}

  async execute(
    scope: InventoryScope,
    { source, items }: StockOutSelection,
  ): Promise<StockOut> {
    assertItemCount(items);
    const ids = linkedIds(items);
    const balances = await requireBalances(this.ledger, scope, ids);
    const products = new Map(
      (await this.catalog.findMany(scope, ids)).map((p) => [p.id, p]),
    );
    const estimated = await this.estimates.estimate(
      scope,
      linkedIds(items.filter((item) => item.quantity === undefined)),
    );
    const suggested = new Map(
      estimated.map((e) => [e.estimate.productId, e.suggested]),
    );

    return this.drafter.draft(scope, {
      source,
      rawPayload: { parser: source },
      balances,
      items: items.map(({ productId, quantity }) => {
        const product = products.get(productId);
        if (!product) throw new StockProductNotFoundError(productId);
        return {
          productId,
          name: product.name,
          quantity:
            quantity === undefined
              ? defaultQuantity(suggested.get(productId), product.unit)
              : Quantity.positive(quantity, product.unit),
        };
      }),
    });
  }
}
