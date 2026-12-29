import { z } from 'zod';
import {
  DraftStatusSchema,
  IntakeItemInputSchema,
  IntakeListQuerySchema,
  IntakeParseTextRequestSchema,
} from './intake.js';
import { ProductSchema } from './product.js';

export const MAX_STOCK_OUT_ITEMS = 200;

export const StockOutSourceSchema = z.enum([
  'natural_language',
  'chat',
  'manual',
  'nudge',
]);
export type StockOutSource = z.infer<typeof StockOutSourceSchema>;

const quantity = IntakeItemInputSchema.shape.quantity;

// Entradas

export const StockOutListQuerySchema = IntakeListQuerySchema;
export type StockOutListQuery = z.infer<typeof StockOutListQuerySchema>;

export const StockOutParseTextRequestSchema = IntakeParseTextRequestSchema;
export type StockOutParseTextRequest = z.infer<
  typeof StockOutParseTextRequestSchema
>;

export const StockOutCreateRequestSchema = z.object({
  source: z.enum(['manual', 'nudge']).default('manual'),
  items: z
    .array(
      z.object({
        productId: z.guid(),
        /** Ausente usa a quantidade usual sugerida ou 1. */
        quantity: quantity.optional(),
      }),
    )
    .min(1)
    .max(MAX_STOCK_OUT_ITEMS),
});
export type StockOutCreateRequest = z.infer<typeof StockOutCreateRequestSchema>;

export const StockOutItemInputSchema = IntakeItemInputSchema.omit({
  category: true,
  unitPrice: true,
}).extend({
  allowZero: z.boolean().default(false),
  /** Aceito por compatibilidade; o servidor usa o saldo real. */
  availableQty: z.number().min(0).nullable().optional(),
  /** Aceito por compatibilidade; o servidor calcula o aviso. */
  warning: z.string().max(1000).nullable().optional(),
});
export type StockOutItemInput = z.infer<typeof StockOutItemInputSchema>;

export const StockOutUpdateRequestSchema = z.object({
  items: z.array(StockOutItemInputSchema).min(1).max(MAX_STOCK_OUT_ITEMS),
});
export type StockOutUpdateRequest = z.infer<typeof StockOutUpdateRequestSchema>;

export const StockOutConfirmRequestSchema = StockOutUpdateRequestSchema;
export type StockOutConfirmRequest = z.infer<
  typeof StockOutConfirmRequestSchema
>;

export const ProductConsumeRequestSchema = z.object({
  quantity,
  note: z.string().max(1000).nullable().optional(),
});
export type ProductConsumeRequest = z.infer<typeof ProductConsumeRequestSchema>;

// Saídas: tolerantes com dados antigos, porque uma falha aqui vira 500.

export const StockOutItemSchema = z.object({
  id: z.string(),
  productId: z.string().nullable(),
  name: z.string(),
  quantity: z.number(),
  unit: z.string(),
  confidence: z.number().nullable(),
  matchedExisting: z.boolean(),
  availableQty: z.number().nullable(),
  warning: z.string().nullable(),
  excluded: z.boolean(),
  sortOrder: z.number(),
});
export type StockOutItem = z.infer<typeof StockOutItemSchema>;

export const StockOutSchema = z.object({
  id: z.string(),
  source: StockOutSourceSchema,
  status: DraftStatusSchema,
  rawInput: z.string().nullable(),
  parser: z.string().nullable(),
  errorMessage: z.string().nullable(),
  confirmedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  items: z.array(StockOutItemSchema),
});
export type StockOut = z.infer<typeof StockOutSchema>;

export const StockOutSummarySchema = z.object({
  id: z.string(),
  source: StockOutSourceSchema,
  status: DraftStatusSchema,
  rawInput: z.string().nullable(),
  itemCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type StockOutSummary = z.infer<typeof StockOutSummarySchema>;

export const StockOutResponseSchema = z.object({ stockOut: StockOutSchema });
export type StockOutResponse = z.infer<typeof StockOutResponseSchema>;

export const StockOutListResponseSchema = z.object({
  stockOuts: z.array(StockOutSummarySchema),
  nextCursor: z.string().nullable(),
});
export type StockOutListResponse = z.infer<typeof StockOutListResponseSchema>;

export const ProductResponseSchema = z.object({ product: ProductSchema });
export type ProductResponse = z.infer<typeof ProductResponseSchema>;

export const StockOutConfirmResponseSchema = z.object({
  stockOut: StockOutSchema,
  /** Um elemento por item aplicado, na ordem dos itens. */
  products: z.array(ProductSchema),
});
export type StockOutConfirmResponse = z.infer<
  typeof StockOutConfirmResponseSchema
>;
