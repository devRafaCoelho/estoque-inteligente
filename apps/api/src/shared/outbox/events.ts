import { ProductCategorySchema, StockUnitSchema } from '@estoque/contracts';
import { z } from 'zod';

// Formato público dos eventos trocados entre módulos (ADR-0028).
// Mudanças incompatíveis exigem um novo tipo, porque pode haver eventos
// antigos pendentes.

const id = z.guid();
const instant = z.iso.datetime({ offset: true });
const quantity = z.number().min(0);
const cents = z.int().min(0);

const origin = {
  userId: id,
  householdId: id.nullable(),
  occurredAt: instant,
};

export const IntakeConfirmedEventSchema = z.object({
  type: z.literal('IntakeConfirmed'),
  ...origin,
  intakeId: id,
  storeName: z.string().nullable(),
  purchasedAt: instant,
  /** Id reservado para o gasto; nulo quando nenhum item tem preço. */
  purchaseId: id.nullable(),
  items: z.array(
    z.object({
      productId: id.nullable(),
      name: z.string(),
      quantity,
      unit: StockUnitSchema,
      category: ProductCategorySchema,
      unitPriceCents: cents.nullable(),
      totalCents: cents.nullable(),
    }),
  ),
});
export type IntakeConfirmedEvent = z.infer<typeof IntakeConfirmedEventSchema>;

export const StockOutConfirmedEventSchema = z.object({
  type: z.literal('StockOutConfirmed'),
  ...origin,
  /** Nulo só em eventos antigos dos atalhos de baixa (ADR-0032). */
  stockOutId: id.nullable(),
  items: z.array(
    z.object({
      productId: id,
      name: z.string(),
      quantity,
      unit: StockUnitSchema,
    }),
  ),
});
export type StockOutConfirmedEvent = z.infer<
  typeof StockOutConfirmedEventSchema
>;

/** Produto excluído (ADR-0030). `batch_created` só existe em eventos antigos. */
export const CatalogChangedEventSchema = z.object({
  type: z.literal('CatalogChanged'),
  ...origin,
  reason: z.enum(['batch_created', 'product_removed']),
});
export type CatalogChangedEvent = z.infer<typeof CatalogChangedEventSchema>;

export const IntegrationEventSchema = z.discriminatedUnion('type', [
  IntakeConfirmedEventSchema,
  StockOutConfirmedEventSchema,
  CatalogChangedEventSchema,
]);
export type IntegrationEvent = z.infer<typeof IntegrationEventSchema>;
export type IntegrationEventType = IntegrationEvent['type'];
export type EventOf<T extends IntegrationEventType> = Extract<
  IntegrationEvent,
  { type: T }
>;
