import type { DashboardAlert, Notification } from '@estoque/contracts';
import { z } from 'zod';

/** Alerta vindo da lista de notificações ou do painel. */
export type NotificationItem = Notification | DashboardAlert;

/** Campos usados para decidir destino e ações do alerta. */
export type NotificationSource = Pick<
  NotificationItem,
  'type' | 'productId' | 'payload'
>;

// Tolerante: cada campo inválido é ignorado sem descartar os demais.
const text = z.string().optional().catch(undefined);
const quantity = z.union([z.number(), z.string()]).optional().catch(undefined);

const PayloadItemSchema = z
  .object({ name: text, suggestedQuantity: quantity, unit: text })
  .catch({});

const NotificationPayloadSchema = z.object({
  action: text,
  productId: text,
  productIds: z.array(text).catch([]),
  suggestedQuantity: quantity,
  unit: text,
  items: z.array(PayloadItemSchema).catch([]),
});

export type NotificationPayload = z.infer<typeof NotificationPayloadSchema>;

/** Lê os campos conhecidos do payload livre de um alerta. */
export function readNotificationPayload(
  notification: NotificationSource,
): NotificationPayload {
  return NotificationPayloadSchema.parse(notification.payload);
}

/** Unidade da sugestão: a do payload ou a do primeiro item. */
export function resolveSuggestedUnit(
  notification: NotificationSource,
): string | null {
  const payload = readNotificationPayload(notification);
  return payload.unit || payload.items[0]?.unit || null;
}
