import type {
  SharedShoppingList,
  ShoppingItem,
  ShoppingList,
  ShoppingSpendEstimate,
  ShoppingViewMode,
} from '@estoque/contracts';
import { countItems, type ListItem } from './list-items.js';
import type { ListRow } from './shopping-list.repository.js';

export const toItemDto = (item: ListItem): ShoppingItem => ({
  ...item,
  createdAt: item.createdAt.toISOString(),
});

export const toListDto = (
  list: ListRow,
  items: ListItem[],
  viewMode: ShoppingViewMode,
  spendEstimate: ShoppingSpendEstimate,
): ShoppingList => ({
  id: list.id,
  title: list.title,
  status: list.status,
  generatedBy: list.generatedBy || null,
  viewMode,
  createdAt: list.createdAt.toISOString(),
  updatedAt: list.updatedAt.toISOString(),
  completedAt: list.completedAt?.toISOString() ?? null,
  items: items.map(toItemDto),
  stats: countItems(items),
  spendEstimate,
});

/** Visão pública: sem ids internos nem detalhes de preço. */
export const toSharedDto = (
  list: ListRow,
  items: ListItem[],
  estimate: ShoppingSpendEstimate,
): SharedShoppingList => ({
  title: list.title,
  items: items.map(({ id, name, suggestedQty, unit, priority, checked }) => ({
    id,
    name,
    suggestedQty,
    unit,
    priority,
    checked,
  })),
  stats: countItems(items),
  spendEstimate: estimate.hasEstimate
    ? {
        currency: estimate.currency,
        estimatedTotal: estimate.estimatedTotal,
        isPartial: estimate.isPartial,
        hasEstimate: true,
      }
    : null,
});
