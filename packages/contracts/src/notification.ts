import { z } from 'zod';

const endpoint = z
  .string()
  .max(2000)
  .regex(/^[a-z][a-z\d+.-]*:\/\/[^\s/]+\S*$/i, 'Informe uma URL válida');

// Nome de domínio com TLD alfabético: exclui IPs, porta e credenciais.
const PUBLIC_HTTPS =
  /^https:\/\/((?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,})(?:[/?#][^\s\\]*)?$/i;
const INTERNAL_TLD =
  /\.(localhost|local|internal|lan|home|arpa|corp|intranet)$/;

/** A API faz requisições a este endereço: só serviços públicos por HTTPS. */
export function isPublicPushEndpoint(value: string): boolean {
  const host = PUBLIC_HTTPS.exec(value)?.[1]?.toLowerCase();
  return host !== undefined && !INTERNAL_TLD.test(host);
}

const key = z.string().min(1).max(255);

// Entradas

export const NotificationListQuerySchema = z.object({
  unreadOnly: z
    .stringbool({ truthy: ['true'], falsy: ['false'] })
    .default(false),
  limit: z
    .string()
    .regex(/^\d+$/, 'Informe um número inteiro')
    .pipe(z.coerce.number<string>().int().min(1).max(100))
    .default(50),
  cursor: z.string().min(1).max(2000).optional(),
});
export type NotificationListQuery = z.infer<typeof NotificationListQuerySchema>;

export const PushSubscribeRequestSchema = z.object({
  endpoint: endpoint.refine(isPublicPushEndpoint, 'Endereço de push inválido'),
  expirationTime: z.number().nullable().optional(),
  keys: z.object({ p256dh: key, auth: key }),
});
export type PushSubscribeRequest = z.infer<typeof PushSubscribeRequestSchema>;

export const PushUnsubscribeRequestSchema = z.object({ endpoint });
export type PushUnsubscribeRequest = z.infer<
  typeof PushUnsubscribeRequestSchema
>;

/** Token de registro do FCM de um aparelho. */
export const PushDeviceRequestSchema = z.object({
  token: z.string().regex(/^[\w:.-]{1,4096}$/, 'Token de aparelho inválido'),
});
export type PushDeviceRequest = z.infer<typeof PushDeviceRequestSchema>;

// Saídas

export const NotificationSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  body: z.string(),
  productId: z.string().nullable(),
  /** Dados livres, que variam com o tipo do alerta. */
  payload: z.record(z.string(), z.unknown()),
  readAt: z.string().nullable(),
  createdAt: z.string(),
  unread: z.boolean(),
});
export type Notification = z.infer<typeof NotificationSchema>;

export const NotificationListResponseSchema = z.object({
  notifications: z.array(NotificationSchema),
  unreadCount: z.number(),
  nextCursor: z.string().nullable(),
});
export type NotificationListResponse = z.infer<
  typeof NotificationListResponseSchema
>;

export const NotificationResponseSchema = z.object({
  notification: NotificationSchema,
});
export type NotificationResponse = z.infer<typeof NotificationResponseSchema>;

export const NotificationUnreadCountResponseSchema = z.object({
  unreadCount: z.number(),
});
export type NotificationUnreadCountResponse = z.infer<
  typeof NotificationUnreadCountResponseSchema
>;

export const NotificationReadAllResponseSchema = z.object({
  updated: z.number(),
  unreadCount: z.number(),
});
export type NotificationReadAllResponse = z.infer<
  typeof NotificationReadAllResponseSchema
>;

export const PushConfigResponseSchema = z.object({
  supported: z.boolean(),
  vapidPublicKey: z.string(),
  /** Opcional para aceitar uma API anterior ao FCM. */
  fcmSupported: z.boolean().optional(),
  pushEnabled: z.boolean(),
  subscriptions: z.number(),
});
export type PushConfigResponse = z.infer<typeof PushConfigResponseSchema>;
