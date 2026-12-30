import type {
  ShoppingOrigin,
  ShoppingPriority,
  StockStatus,
  StockUnit,
} from '@estoque/contracts';
import { byPriority, normalizeName, roundQuantity } from '../list-items.js';

export interface StockProduct {
  id: string;
  name: string;
  quantity: number;
  minQuantity: number;
  unit: StockUnit;
  stockStatus: StockStatus;
  avgUnitPrice: number | null;
}

export interface RuleOutcome {
  origin: ShoppingOrigin;
  priority: ShoppingPriority;
  quantity: number;
}

/** Uma razão para sugerir a compra de um produto. */
export interface SuggestionRule {
  suggest(product: StockProduct): RuleOutcome | null;
}

export interface Suggestion {
  productId: string;
  name: string;
  suggestedQty: number;
  unit: StockUnit;
  priority: ShoppingPriority;
  origin: ShoppingOrigin;
}

/** Escolhe, para cada produto, a sugestão de maior prioridade. */
export class SuggestionGenerator {
  constructor(private readonly rules: readonly SuggestionRule[]) {}

  suggestFor(product: StockProduct): Suggestion | null {
    let best: RuleOutcome | null = null;
    for (const rule of this.rules) {
      const outcome = rule.suggest(product);
      if (
        outcome &&
        (!best || byPriority(outcome.priority, best.priority) < 0)
      ) {
        best = outcome;
      }
    }
    return (
      best && {
        productId: product.id,
        name: product.name,
        suggestedQty: roundQuantity(best.quantity),
        unit: product.unit,
        priority: best.priority,
        origin: best.origin,
      }
    );
  }

  suggest(products: readonly StockProduct[]): Suggestion[] {
    return products
      .flatMap((p) => this.suggestFor(p) ?? [])
      .sort(
        (a, b) =>
          byPriority(a.priority, b.priority) || a.name.localeCompare(b.name),
      );
  }
}

/** Descarta o que já está na lista, pelo produto ou pelo nome. */
export function missingSuggestions(
  suggestions: readonly Suggestion[],
  current: readonly { productId: string | null; name: string }[],
): Suggestion[] {
  const ids = new Set(current.map((i) => i.productId));
  const names = new Set(current.map((i) => normalizeName(i.name)));
  return suggestions.filter(
    (s) => !ids.has(s.productId) && !names.has(normalizeName(s.name)),
  );
}
