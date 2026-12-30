import { z } from 'zod';
import { atLeastOneField } from './common.js';
import { ProductCategorySchema, StockUnitSchema } from './reference.js';

export const StockStatusSchema = z.enum(['ok', 'low', 'out']);
export type StockStatus = z.infer<typeof StockStatusSchema>;

// Os tetos acompanham a capacidade das colunas.
const name = z.string().min(1).max(200);
const quantity = z.number().min(0).max(999_999_999);
const price = z.number().min(0).max(9_999_999_999).nullable();
const days = z.int().min(1).max(2_147_483_647).nullable();
const notes = z.string().nullable();

// Entradas

// O saldo só muda por rascunho confirmado (ADR-0032).
const noBalance = z
  .never({
    error: 'O saldo só muda por uma entrada ou baixa confirmada',
  })
  .optional();

export const ProductListQuerySchema = z.object({
  category: ProductCategorySchema.optional(),
  status: StockStatusSchema.optional(),
  search: z.string().max(200).optional(),
  active: z.stringbool({ truthy: ['true'], falsy: ['false'] }).optional(),
  limit: z
    .string()
    .regex(/^\d+$/, 'Informe um número inteiro')
    .pipe(z.coerce.number<string>().int().min(1).max(100))
    .optional(),
  cursor: z.string().min(1).max(2000).optional(),
});
export type ProductListQuery = z.infer<typeof ProductListQuerySchema>;

export const ProductCreateRequestSchema = z.object({
  name,
  category: ProductCategorySchema.default('other'),
  quantity: noBalance,
  unit: StockUnitSchema.default('un'),
  minQuantity: quantity.default(1),
  avgUnitPrice: price.optional(),
  repurchaseDays: days.optional(),
  notes: notes.optional(),
});
export type ProductCreateRequest = z.infer<typeof ProductCreateRequestSchema>;

export const ProductBatchCreateRequestSchema = z.object({
  products: z.array(ProductCreateRequestSchema).min(1).max(50),
});
export type ProductBatchCreateRequest = z.infer<
  typeof ProductBatchCreateRequestSchema
>;

export const ProductUpdateRequestSchema = atLeastOneField(
  z.object({
    name: name.optional(),
    category: ProductCategorySchema.optional(),
    quantity: noBalance,
    unit: StockUnitSchema.optional(),
    minQuantity: quantity.optional(),
    avgUnitPrice: price.optional(),
    repurchaseDays: days.optional(),
    notes: notes.optional(),
    active: z.boolean().optional(),
  }),
);
export type ProductUpdateRequest = z.infer<typeof ProductUpdateRequestSchema>;

export const ProductAliasCreateRequestSchema = z.object({
  alias: z.string().trim().min(1).max(255),
});
export type ProductAliasCreateRequest = z.infer<
  typeof ProductAliasCreateRequestSchema
>;

// Saídas: tolerantes com dados antigos, porque uma falha aqui vira 500.

export const ProductSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  quantity: z.number(),
  unit: z.string(),
  minQuantity: z.number(),
  stockStatus: StockStatusSchema,
  avgUnitPrice: z.number().nullable(),
  lastPurchasedAt: z.string().nullable(),
  lastConsumedAt: z.string().nullable(),
  avgWeeklyUsage: z.number().nullable(),
  repurchaseDays: z.number().nullable(),
  active: z.boolean(),
});
export type Product = z.infer<typeof ProductSchema>;

export const ProductMovementSchema = z.object({
  id: z.string(),
  type: z.string(),
  quantity: z.number(),
  unit: z.string(),
  quantityBefore: z.number(),
  quantityAfter: z.number(),
  note: z.string().nullable(),
  createdAt: z.string(),
});
export type ProductMovement = z.infer<typeof ProductMovementSchema>;

export const ProductDetailSchema = ProductSchema.extend({
  notes: z.string().nullable(),
  consumptionCycleDays: z.number().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  movements: z.array(ProductMovementSchema),
});
export type ProductDetail = z.infer<typeof ProductDetailSchema>;

export const ProductListResponseSchema = z.object({
  products: z.array(ProductSchema),
  /** Presente só quando a paginação foi pedida. */
  nextCursor: z.string().nullable().optional(),
});
export type ProductListResponse = z.infer<typeof ProductListResponseSchema>;

export const ProductDetailResponseSchema = z.object({
  product: ProductDetailSchema,
});
export type ProductDetailResponse = z.infer<typeof ProductDetailResponseSchema>;

export const ProductBatchErrorSchema = z.object({
  index: z.number(),
  name: z.string(),
  error: z.string(),
});
export type ProductBatchError = z.infer<typeof ProductBatchErrorSchema>;

export const ProductBatchResponseSchema = z.object({
  created: z.array(ProductDetailSchema),
  errors: z.array(ProductBatchErrorSchema),
  createdCount: z.number(),
  errorCount: z.number(),
});
export type ProductBatchResponse = z.infer<typeof ProductBatchResponseSchema>;

export const ProductDeleteResponseSchema = z.object({
  deleted: z.literal(true),
  productId: z.string(),
});
export type ProductDeleteResponse = z.infer<typeof ProductDeleteResponseSchema>;

export const ProductAliasSchema = z.object({
  id: z.string(),
  productId: z.string(),
  alias: z.string(),
  createdAt: z.string(),
});
export type ProductAlias = z.infer<typeof ProductAliasSchema>;

export const ProductAliasListResponseSchema = z.object({
  aliases: z.array(ProductAliasSchema),
});
export type ProductAliasListResponse = z.infer<
  typeof ProductAliasListResponseSchema
>;

export const ProductAliasResponseSchema = z.object({
  alias: ProductAliasSchema,
});
export type ProductAliasResponse = z.infer<typeof ProductAliasResponseSchema>;

export const ProductAliasDeleteResponseSchema = z.object({
  deleted: z.literal(true),
  aliasId: z.string(),
});
export type ProductAliasDeleteResponse = z.infer<
  typeof ProductAliasDeleteResponseSchema
>;
