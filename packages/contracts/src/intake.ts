import { z } from 'zod';
import { ProductSchema } from './product.js';
import { ProductCategorySchema, StockUnitSchema } from './reference.js';

export const MAX_INTAKE_ITEMS = 200;

export const DraftStatusSchema = z.enum(['draft', 'confirmed', 'cancelled']);
export type DraftStatus = z.infer<typeof DraftStatusSchema>;

export const IntakeSourceSchema = z.enum([
  'natural_language',
  'nf_qr',
  'receipt_photo',
  'manual',
  'chat',
]);
export type IntakeSource = z.infer<typeof IntakeSourceSchema>;

const optionalText = (max: number) => z.string().max(max).nullable().optional();

// Entradas

export const IntakeListQuerySchema = z.object({
  // Validado pela aplicação, que responde `400` como o legado.
  status: z.string().max(40).default('draft'),
  limit: z
    .string()
    .regex(/^\d+$/, 'Informe um número inteiro')
    .pipe(z.coerce.number<string>().int().min(1).max(50))
    .default(20),
  cursor: z.string().min(1).max(2000).optional(),
});
export type IntakeListQuery = z.infer<typeof IntakeListQuerySchema>;

export const IntakeItemInputSchema = z.object({
  id: z.guid().nullable().optional(),
  productId: z.guid().nullable().optional(),
  name: z.string().min(1).max(200),
  quantity: z.number().min(0.001).max(999_999_999),
  unit: StockUnitSchema,
  category: ProductCategorySchema.nullable().optional(),
  unitPrice: z.number().min(0).max(9_999_999_999).nullable().optional(),
  excluded: z.boolean().default(false),
  confidence: z.number().min(0).max(1).nullable().optional(),
  matchedExisting: z.boolean().optional(),
  sortOrder: z.int().min(0).max(2_147_483_647).optional(),
});
export type IntakeItemInput = z.infer<typeof IntakeItemInputSchema>;

const items = z.array(IntakeItemInputSchema).min(1).max(MAX_INTAKE_ITEMS);

export const IntakeCreateRequestSchema = z.object({
  storeName: optionalText(200),
  items,
});
export type IntakeCreateRequest = z.infer<typeof IntakeCreateRequestSchema>;

export const IntakeUpdateRequestSchema = z.object({
  storeName: optionalText(200),
  items,
});
export type IntakeUpdateRequest = z.infer<typeof IntakeUpdateRequestSchema>;

export const IdempotencyKeySchema = z
  .string()
  .regex(
    /^[\x21-\x7E]{1,255}$/,
    'Idempotency-Key deve ter de 1 a 255 caracteres ASCII visíveis',
  );

export const IntakeConfirmRequestSchema = z.object({
  storeName: optionalText(200),
  /** Data ou data e hora ISO 8601. Ausente usa o instante da confirmação. */
  purchasedAt: z
    .union([z.iso.date(), z.iso.datetime({ offset: true })])
    .nullable()
    .optional(),
  items,
});
export type IntakeConfirmRequest = z.infer<typeof IntakeConfirmRequestSchema>;

export const IntakeParseTextRequestSchema = z.object({
  text: z.string().min(3).max(4000),
});
export type IntakeParseTextRequest = z.infer<
  typeof IntakeParseTextRequestSchema
>;

export const IntakeParseNfRequestSchema = z
  .object({
    qrContent: optionalText(4000),
    accessKey: optionalText(80),
    /** Aceito por compatibilidade; a UF vem sempre da chave. */
    stateCode: z
      .union([z.string().length(2), z.literal('')])
      .nullable()
      .optional(),
  })
  .refine(
    (body) => body.qrContent !== undefined || body.accessKey !== undefined,
    'Envie qrContent (URL do QR) ou accessKey (chave de 44 dígitos)',
  );
export type IntakeParseNfRequest = z.infer<typeof IntakeParseNfRequestSchema>;

// Saídas: tolerantes com dados antigos, porque uma falha aqui vira 500.

export const IntakeItemSchema = z.object({
  id: z.string(),
  productId: z.string().nullable(),
  name: z.string(),
  quantity: z.number(),
  unit: z.string(),
  category: z.string().nullable(),
  unitPrice: z.number().nullable(),
  confidence: z.number().nullable(),
  matchedExisting: z.boolean(),
  excluded: z.boolean(),
  sortOrder: z.number(),
});
export type IntakeItem = z.infer<typeof IntakeItemSchema>;

export const IntakeSchema = z.object({
  id: z.string(),
  source: IntakeSourceSchema,
  status: DraftStatusSchema,
  rawInput: z.string().nullable(),
  stateCode: z.string().nullable(),
  /** A imagem do cupom não é guardada (ADR-0009). */
  mediaUrl: z.null(),
  storeName: z.string().nullable(),
  errorMessage: z.string().nullable(),
  parser: z.string().nullable(),
  confirmedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  items: z.array(IntakeItemSchema),
});
export type Intake = z.infer<typeof IntakeSchema>;

export const IntakeSummarySchema = z.object({
  id: z.string(),
  source: IntakeSourceSchema,
  status: DraftStatusSchema,
  rawInput: z.string().nullable(),
  storeName: z.string().nullable(),
  itemCount: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type IntakeSummary = z.infer<typeof IntakeSummarySchema>;

export const IntakeResponseSchema = z.object({ intake: IntakeSchema });
export type IntakeResponse = z.infer<typeof IntakeResponseSchema>;

export const IntakeListResponseSchema = z.object({
  intakes: z.array(IntakeSummarySchema),
  nextCursor: z.string().nullable(),
});
export type IntakeListResponse = z.infer<typeof IntakeListResponseSchema>;

export const DraftClearResponseSchema = z.object({ cleared: z.number() });
export type DraftClearResponse = z.infer<typeof DraftClearResponseSchema>;

export const ConfirmedPurchaseSchema = z.object({
  id: z.string(),
  totalAmount: z.number(),
  storeName: z.string().nullable(),
  purchasedAt: z.string(),
});
export type ConfirmedPurchase = z.infer<typeof ConfirmedPurchaseSchema>;

export const IntakeConfirmResponseSchema = z.object({
  intake: IntakeSchema,
  /** Um elemento por item aplicado, na ordem dos itens. */
  products: z.array(ProductSchema),
  purchase: ConfirmedPurchaseSchema.nullable(),
});
export type IntakeConfirmResponse = z.infer<typeof IntakeConfirmResponseSchema>;
