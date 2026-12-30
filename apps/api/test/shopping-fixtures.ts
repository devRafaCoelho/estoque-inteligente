import { randomUUID } from 'node:crypto';
import type { ListItem, NewItem } from '../src/modules/shopping/list-items.js';
import type { StockProduct } from '../src/modules/shopping/suggestions/suggestion-rule.js';

export const newItem = (extra: Partial<NewItem> = {}): NewItem => ({
  productId: null,
  name: 'Arroz',
  suggestedQty: 2,
  unit: 'kg',
  priority: 'medium',
  origin: 'manual',
  ...extra,
});

export const listItem = (extra: Partial<ListItem> = {}): ListItem => ({
  ...newItem(),
  id: randomUUID(),
  checked: false,
  sortOrder: 0,
  createdAt: new Date('2026-12-01T00:00:00Z'),
  ...extra,
});

export const stockProduct = (
  extra: Partial<StockProduct> = {},
): StockProduct => ({
  id: randomUUID(),
  name: 'Arroz',
  quantity: 0,
  minQuantity: 3,
  unit: 'kg',
  stockStatus: 'out',
  avgUnitPrice: null,
  ...extra,
});
