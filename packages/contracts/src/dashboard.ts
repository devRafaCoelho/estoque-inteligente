import { z } from 'zod';
import { ProductSchema } from './product.js';

export const DashboardAlertSchema = z.object({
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
export type DashboardAlert = z.infer<typeof DashboardAlertSchema>;

export const DashboardStatsResponseSchema = z.object({
  stats: z.object({
    total: z.number(),
    ok: z.number(),
    low: z.number(),
    out: z.number(),
    unreadNotifications: z.number(),
  }),
  criticalProducts: z.array(ProductSchema),
  recentAlerts: z.array(DashboardAlertSchema),
});
export type DashboardStatsResponse = z.infer<
  typeof DashboardStatsResponseSchema
>;
