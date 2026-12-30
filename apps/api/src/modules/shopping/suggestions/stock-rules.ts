import {
  SuggestionGenerator,
  type RuleOutcome,
  type StockProduct,
  type SuggestionRule,
} from './suggestion-rule.js';

export class OutOfStockRule implements SuggestionRule {
  suggest(product: StockProduct): RuleOutcome | null {
    if (product.stockStatus !== 'out') return null;
    return {
      origin: 'out_of_stock',
      priority: 'high',
      quantity: Math.max(product.minQuantity || 1, 1),
    };
  }
}

export class LowStockRule implements SuggestionRule {
  suggest(product: StockProduct): RuleOutcome | null {
    if (product.stockStatus !== 'low') return null;
    return {
      origin: 'low_stock',
      priority: 'high',
      quantity: Math.max((product.minQuantity || 1) - product.quantity, 1),
    };
  }
}

export const defaultGenerator = () =>
  new SuggestionGenerator([new OutOfStockRule(), new LowStockRule()]);
