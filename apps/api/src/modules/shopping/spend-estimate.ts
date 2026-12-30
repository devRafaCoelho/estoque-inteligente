import type { ShoppingSpendEstimate } from '@estoque/contracts';
import type { ListItem } from './list-items.js';

const round = (value: number) => Math.round(value * 100) / 100;

/** Estima o custo dos itens pendentes com quantidade e preço conhecidos. */
export function estimateSpend(
  items: readonly ListItem[],
  prices: ReadonlyMap<string, number | null>,
): ShoppingSpendEstimate {
  let estimatedTotal = 0;
  let pricedItemCount = 0;
  let unpricedItemCount = 0;
  const unpricedItems: ShoppingSpendEstimate['unpricedItems'] = [];
  const seen = new Set<string>();

  for (const item of items) {
    const quantity = item.suggestedQty;
    if (item.checked || !quantity || quantity <= 0) continue;
    const price = item.productId ? prices.get(item.productId) : null;
    if (price && price > 0) {
      estimatedTotal = round(estimatedTotal + round(quantity * price));
      pricedItemCount += 1;
      continue;
    }
    unpricedItemCount += 1;
    const key = item.productId ?? `name:${item.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unpricedItems.push({
      itemId: item.id,
      productId: item.productId,
      name: item.name,
      quantity,
      unit: item.unit,
      canSetPrice: item.productId !== null,
    });
  }

  return {
    currency: 'BRL',
    estimatedTotal,
    pricedItemCount,
    unpricedItemCount,
    isPartial: pricedItemCount > 0 && unpricedItemCount > 0,
    hasEstimate: pricedItemCount > 0,
    unpricedItems,
  };
}
