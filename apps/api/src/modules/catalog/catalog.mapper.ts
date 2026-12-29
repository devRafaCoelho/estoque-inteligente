import type {
  Product,
  ProductAlias,
  ProductDetail,
  ProductMovement,
} from '@estoque/contracts';
import type {
  Product as StoredProduct,
  ProductAlia as StoredAlias,
} from '../../generated/prisma/client.js';
import { stockStatus } from './stock-status.js';

/** Produto com os decimais já convertidos em número. */
export interface ProductRow {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  minQuantity: number;
  avgUnitPrice: number | null;
  lastPurchasedAt: Date | null;
  lastConsumedAt: Date | null;
  avgWeeklyUsage: number | null;
  consumptionCycleDays: number | null;
  repurchaseDays: number | null;
  notes: string | null;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export type AliasRow = Pick<
  StoredAlias,
  'id' | 'productId' | 'alias' | 'createdAt'
>;

const iso = (value: Date | null) => value?.toISOString() ?? null;
const num = (value: { toNumber(): number } | null) => value?.toNumber() ?? null;

export const fromStored = (row: StoredProduct): ProductRow => ({
  id: row.id,
  name: row.name,
  category: row.category,
  quantity: row.quantity.toNumber(),
  unit: row.unit,
  minQuantity: row.minQuantity.toNumber(),
  avgUnitPrice: num(row.avgUnitPrice),
  lastPurchasedAt: row.lastPurchasedAt,
  lastConsumedAt: row.lastConsumedAt,
  avgWeeklyUsage: num(row.avgWeeklyUsage),
  consumptionCycleDays: row.consumptionCycleDays,
  repurchaseDays: row.repurchaseDays,
  notes: row.notes,
  active: row.active,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

export const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  name: row.name,
  category: row.category,
  quantity: row.quantity,
  unit: row.unit,
  minQuantity: row.minQuantity,
  stockStatus: stockStatus(row.quantity, row.minQuantity),
  avgUnitPrice: row.avgUnitPrice,
  lastPurchasedAt: iso(row.lastPurchasedAt),
  lastConsumedAt: iso(row.lastConsumedAt),
  avgWeeklyUsage: row.avgWeeklyUsage,
  repurchaseDays: row.repurchaseDays || null,
  active: row.active,
});

export const toProductDetail = (
  row: ProductRow,
  movements: ProductMovement[],
): ProductDetail => ({
  ...toProduct(row),
  notes: row.notes || null,
  consumptionCycleDays: row.consumptionCycleDays || null,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
  movements,
});

export const toAlias = (row: AliasRow): ProductAlias => ({
  id: row.id,
  productId: row.productId,
  alias: row.alias,
  createdAt: row.createdAt.toISOString(),
});
