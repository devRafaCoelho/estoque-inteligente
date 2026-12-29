import { NoMatchingProductsError } from '../../domain/errors.js';
import { Quantity } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';
import type { StockOut } from '../../domain/stock-out.js';
import { storable } from '../intake-drafter.js';
import type { ProductCatalog } from '../ports/product-catalog.js';
import type { ProductMatcher } from '../ports/product-matcher.js';
import type { StockLedger } from '../ports/stock-ledger.js';
import type { TextParser } from '../ports/text-parser.js';
import {
  assertItemCount,
  linkedIds,
  type StockOutDrafter,
} from '../stock-out-drafts.js';

export class ParseStockOutText {
  constructor(
    private readonly parser: TextParser,
    private readonly catalog: ProductCatalog,
    private readonly matcher: ProductMatcher,
    private readonly ledger: StockLedger,
    private readonly drafter: StockOutDrafter,
  ) {}

  async execute(
    scope: InventoryScope,
    text: string,
    source: 'natural_language' | 'chat' = 'natural_language',
  ): Promise<StockOut> {
    const { aiConfigured } = this.parser;
    const hints = aiConfigured ? await this.catalog.hints(scope) : [];
    // Fora de transação: a IA pode levar vários segundos.
    const parsed = await this.parser.parse(text, 'consume', hints);
    assertItemCount(parsed.items);
    const items = parsed.items.map((item) => ({
      ...item,
      name: storable(item.name).trim().slice(0, 200),
    }));
    const matches = await this.matcher.match(
      scope,
      items.map((item) => item.name),
    );
    const matched = items.flatMap((item, i) => {
      const product = matches[i];
      return product
        ? [
            {
              productId: product.id,
              name: item.name,
              quantity: Quantity.positive(item.quantity, item.unit),
              confidence: item.confidence,
              matchedExisting: true,
            },
          ]
        : [];
    });
    const balances = await this.ledger.read(scope, linkedIds(matched));
    const kept = matched.filter((item) => balances.has(item.productId));
    if (!kept.length) throw new NoMatchingProductsError();

    const discarded = items.length - kept.length;
    return this.drafter.draft(
      scope,
      {
        source,
        rawInput: storable(text),
        rawPayload: {
          parser: parsed.parser,
          action: parsed.action,
          modelItems: items,
          matchedCount: kept.length,
          unmatchedCount: discarded,
          aiConfigured,
        },
        items: kept,
        balances,
      },
      discarded,
    );
  }
}
