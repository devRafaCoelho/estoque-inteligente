import { z } from 'zod';
import { atLeastOneField } from './common.js';
import { StockUnitSchema } from './reference.js';

export const ShoppingPrioritySchema = z.enum(['high', 'medium', 'low']);
export type ShoppingPriority = z.infer<typeof ShoppingPrioritySchema>;

export const ShoppingOriginSchema = z.enum([
  'low_stock',
  'out_of_stock',
  'repurchase_time',
  'ai',
  'manual',
]);
export type ShoppingOrigin = z.infer<typeof ShoppingOriginSchema>;

export const ShoppingViewModeSchema = z.enum(['list', 'paper']);
export type ShoppingViewMode = z.infer<typeof ShoppingViewModeSchema>;

const name = z.string().trim().min(1).max(200);
const quantity = z.number().min(0.001).max(999_999_999).nullable();
const productId = z.guid().nullable();

// Entradas

export const ShoppingPreviewQuerySchema = z.object({
  // Validado pela aplicação, que responde `400` como o legado.
  mode: z.string().max(40).default('rules'),
});
export type ShoppingPreviewQuery = z.infer<typeof ShoppingPreviewQuerySchema>;

export const ShoppingListGenerateRequestSchema = z.object({
  mode: z.literal('rules').default('rules'),
});
export type ShoppingListGenerateRequest = z.infer<
  typeof ShoppingListGenerateRequestSchema
>;

export const ShoppingViewModeRequestSchema = z.object({
  viewMode: ShoppingViewModeSchema,
});
export type ShoppingViewModeRequest = z.infer<
  typeof ShoppingViewModeRequestSchema
>;

export const ShoppingItemAddRequestSchema = z
  .object({
    text: z.string().trim().min(1).max(500).optional(),
    name: name.optional(),
    productId: productId.optional(),
    suggestedQty: quantity.optional(),
    unit: StockUnitSchema.optional(),
    priority: ShoppingPrioritySchema.default('medium'),
  })
  .refine(
    (body) => body.text !== undefined || body.name !== undefined,
    'Informe "text" (ex.: 2kg arroz) ou "name"',
  );
export type ShoppingItemAddRequest = z.infer<
  typeof ShoppingItemAddRequestSchema
>;

export const ShoppingItemUpdateRequestSchema = atLeastOneField(
  z.object({
    name: name.optional(),
    suggestedQty: quantity.optional(),
    unit: StockUnitSchema.optional(),
    priority: ShoppingPrioritySchema.optional(),
    checked: z.boolean().optional(),
    productId: productId.optional(),
  }),
);
export type ShoppingItemUpdateRequest = z.infer<
  typeof ShoppingItemUpdateRequestSchema
>;

export const SharedShoppingItemUpdateRequestSchema = z.object({
  checked: z.boolean(),
});
export type SharedShoppingItemUpdateRequest = z.infer<
  typeof SharedShoppingItemUpdateRequestSchema
>;

// Saídas

export const ShoppingItemSchema = z.object({
  id: z.string(),
  productId: z.string().nullable(),
  name: z.string(),
  suggestedQty: z.number().nullable(),
  unit: z.string(),
  priority: ShoppingPrioritySchema,
  origin: ShoppingOriginSchema,
  checked: z.boolean(),
  sortOrder: z.number(),
  createdAt: z.string(),
});
export type ShoppingItem = z.infer<typeof ShoppingItemSchema>;

const stats = z.object({
  total: z.number(),
  checked: z.number(),
  pending: z.number(),
});

export const ShoppingSpendEstimateSchema = z.object({
  currency: z.string(),
  estimatedTotal: z.number(),
  pricedItemCount: z.number(),
  unpricedItemCount: z.number(),
  isPartial: z.boolean(),
  hasEstimate: z.boolean(),
  unpricedItems: z.array(
    z.object({
      itemId: z.string().nullable(),
      productId: z.string().nullable(),
      name: z.string(),
      quantity: z.number().nullable(),
      unit: z.string(),
      canSetPrice: z.boolean(),
    }),
  ),
});
export type ShoppingSpendEstimate = z.infer<typeof ShoppingSpendEstimateSchema>;

export const ShoppingListSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  generatedBy: z.string().nullable(),
  viewMode: ShoppingViewModeSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().nullable(),
  items: z.array(ShoppingItemSchema),
  stats,
  spendEstimate: ShoppingSpendEstimateSchema.nullable(),
});
export type ShoppingList = z.infer<typeof ShoppingListSchema>;

export const ShoppingListResponseSchema = z.object({
  list: ShoppingListSchema,
});
export type ShoppingListResponse = z.infer<typeof ShoppingListResponseSchema>;

export const ShoppingSuggestionsSchema = z.object({
  mode: z.literal('rules'),
  newCount: z.number(),
  newSuggestions: z.array(
    z.object({
      name: z.string(),
      suggestedQty: z.number(),
      unit: z.string(),
      priority: ShoppingPrioritySchema,
      origin: ShoppingOriginSchema,
    }),
  ),
  pendingCount: z.number(),
  pendingNames: z.array(z.string()),
});
export type ShoppingSuggestions = z.infer<typeof ShoppingSuggestionsSchema>;

export const ShoppingSuggestionsResponseSchema = z.object({
  preview: ShoppingSuggestionsSchema,
});
export type ShoppingSuggestionsResponse = z.infer<
  typeof ShoppingSuggestionsResponseSchema
>;

export const ShoppingItemAddResponseSchema = z.object({
  items: z.array(ShoppingItemSchema),
  item: ShoppingItemSchema,
  createdCount: z.number(),
  updatedCount: z.number(),
  list: ShoppingListSchema,
});
export type ShoppingItemAddResponse = z.infer<
  typeof ShoppingItemAddResponseSchema
>;

export const ShoppingItemResponseSchema = z.object({
  item: ShoppingItemSchema,
});
export type ShoppingItemResponse = z.infer<typeof ShoppingItemResponseSchema>;

export const ShoppingItemDeleteResponseSchema = z.object({
  deleted: z.literal(true),
});
export type ShoppingItemDeleteResponse = z.infer<
  typeof ShoppingItemDeleteResponseSchema
>;

// Compartilhamento

export const ShoppingShareCreateResponseSchema = z.object({
  shareId: z.string(),
  token: z.string(),
  expiresAt: z.string(),
  listId: z.string(),
});
export type ShoppingShareCreateResponse = z.infer<
  typeof ShoppingShareCreateResponseSchema
>;

export const ShoppingShareListResponseSchema = z.object({
  shares: z.array(
    z.object({
      shareId: z.string(),
      expiresAt: z.string(),
      createdAt: z.string(),
    }),
  ),
});
export type ShoppingShareListResponse = z.infer<
  typeof ShoppingShareListResponseSchema
>;

export const ShoppingShareRevokeResponseSchema = z.object({
  revoked: z.literal(true),
  shareId: z.string(),
});
export type ShoppingShareRevokeResponse = z.infer<
  typeof ShoppingShareRevokeResponseSchema
>;

export const SharedShoppingItemSchema = z.object({
  id: z.string(),
  name: z.string(),
  suggestedQty: z.number().nullable(),
  unit: z.string(),
  priority: ShoppingPrioritySchema,
  checked: z.boolean(),
});
export type SharedShoppingItem = z.infer<typeof SharedShoppingItemSchema>;

export const SharedShoppingListSchema = z.object({
  title: z.string(),
  items: z.array(SharedShoppingItemSchema),
  stats,
  spendEstimate: z
    .object({
      currency: z.string(),
      estimatedTotal: z.number(),
      isPartial: z.boolean(),
      hasEstimate: z.literal(true),
    })
    .nullable(),
});
export type SharedShoppingList = z.infer<typeof SharedShoppingListSchema>;

export const SharedShoppingListResponseSchema = z.object({
  list: SharedShoppingListSchema,
});
export type SharedShoppingListResponse = z.infer<
  typeof SharedShoppingListResponseSchema
>;

export const SharedShoppingItemResponseSchema = z.object({
  list: SharedShoppingListSchema,
  item: SharedShoppingItemSchema.nullable(),
});
export type SharedShoppingItemResponse = z.infer<
  typeof SharedShoppingItemResponseSchema
>;
