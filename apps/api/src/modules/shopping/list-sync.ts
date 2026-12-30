import {
  isPendingSuggestion,
  normalizeName,
  type ListItem,
  type NewItem,
} from './list-items.js';
import {
  missingSuggestions,
  type StockProduct,
  type SuggestionGenerator,
} from './suggestions/suggestion-rule.js';

export interface SyncPlan {
  create: NewItem[];
  update: ListItem[];
  remove: string[];
}

/** Itens comprados que já estavam na lista no momento da confirmação. */
export function purchasedItems(
  items: readonly ListItem[],
  bought: readonly { productId: string | null; name: string }[],
  at: Date,
): string[] {
  const ids = new Set(bought.flatMap((b) => b.productId ?? []));
  const names = new Set(bought.map((b) => normalizeName(b.name)));
  return items
    .filter(
      (i) =>
        i.createdAt <= at &&
        ((i.productId !== null && ids.has(i.productId)) ||
          names.has(normalizeName(i.name))),
    )
    .map((i) => i.id);
}

/** Recalcula as sugestões dos produtos que tiveram baixa. */
export function planRestock(
  items: readonly ListItem[],
  products: readonly StockProduct[],
  generator: SuggestionGenerator,
  allowNew: boolean,
): SyncPlan {
  const plan: SyncPlan = { create: [], update: [], remove: [] };
  const byId = new Map(products.map((p) => [p.id, p]));
  for (const item of items) {
    const product = item.productId ? byId.get(item.productId) : undefined;
    if (!product || !isPendingSuggestion(item)) continue;
    const next = generator.suggestFor(product);
    if (next) plan.update.push({ ...item, ...next });
    else plan.remove.push(item.id);
  }
  if (allowNew) {
    plan.create = missingSuggestions(generator.suggest(products), items);
  }
  return plan;
}
