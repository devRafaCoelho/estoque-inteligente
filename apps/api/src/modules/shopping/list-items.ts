import type {
  ShoppingOrigin,
  ShoppingPriority,
  StockUnit,
} from '@estoque/contracts';

export interface NewItem {
  productId: string | null;
  name: string;
  suggestedQty: number | null;
  unit: StockUnit;
  priority: ShoppingPriority;
  origin: ShoppingOrigin;
}

export interface ListItem extends NewItem {
  id: string;
  checked: boolean;
  sortOrder: number;
  createdAt: Date;
}

export const MAX_NAME = 200;
const MAX_QUANTITY = 999_999_999;
const RANK: Record<ShoppingPriority, number> = { high: 0, medium: 1, low: 2 };

export const byPriority = (a: ShoppingPriority, b: ShoppingPriority) =>
  RANK[a] - RANK[b];
export const higherPriority = (a: ShoppingPriority, b: ShoppingPriority) =>
  RANK[a] <= RANK[b] ? a : b;

export const isSuggestion = (item: NewItem) => item.origin !== 'manual';
export const isPendingSuggestion = (item: ListItem) =>
  !item.checked && isSuggestion(item);

export const normalizeName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');

export const itemKey = ({ name, unit }: { name: string; unit: string }) =>
  `${normalizeName(name)}::${unit}`;

export const roundQuantity = (value: number) =>
  Math.min(Math.max(Math.round(value * 1000) / 1000, 0.001), MAX_QUANTITY);

function sum(a: number | null, b: number | null): number | null {
  if (a === null && b === null) return null;
  return roundQuantity((a ?? 0) + (b ?? 0));
}

const merge = <T extends NewItem>(base: T, extra: NewItem): T => ({
  ...base,
  suggestedQty: sum(base.suggestedQty, extra.suggestedQty),
  priority: higherPriority(base.priority, extra.priority),
  productId: base.productId ?? extra.productId,
});

/** Soma itens repetidos entre si e com os pendentes da lista. */
export function planAddition(
  current: readonly ListItem[],
  incoming: readonly NewItem[],
): { create: NewItem[]; update: ListItem[] } {
  const pending = new Map<string, ListItem>();
  for (const item of current) {
    const key = itemKey(item);
    if (!item.checked && !pending.has(key)) pending.set(key, item);
  }
  const create = new Map<string, NewItem>();
  const update = new Map<string, ListItem>();
  for (const item of incoming) {
    const key = itemKey(item);
    const existing = update.get(key) ?? pending.get(key);
    if (existing) {
      update.set(key, merge(existing, item));
      continue;
    }
    const fresh = create.get(key);
    create.set(key, fresh ? merge(fresh, item) : item);
  }
  return { create: [...create.values()], update: [...update.values()] };
}

/** Pendentes primeiro, depois prioridade e ordem de inclusão. */
export const sortItems = (items: readonly ListItem[]): ListItem[] =>
  [...items].sort(
    (a, b) =>
      Number(a.checked) - Number(b.checked) ||
      byPriority(a.priority, b.priority) ||
      a.sortOrder - b.sortOrder ||
      a.createdAt.getTime() - b.createdAt.getTime(),
  );

export function countItems(items: readonly { checked: boolean }[]) {
  const checked = items.filter((i) => i.checked).length;
  return { total: items.length, checked, pending: items.length - checked };
}
