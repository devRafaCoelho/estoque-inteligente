import type { Notification, Recipient } from '../../domain/notification.js';

/**
 * `immediate` participa da transação da avaliação; `after_commit` roda
 * depois dela; `digest` só atende o resumo periódico.
 */
export type ChannelTiming = 'immediate' | 'after_commit' | 'digest';

export interface Delivery {
  readonly recipient: Recipient;
  readonly notifications: readonly Notification[];
  readonly now: Date;
}

/** Destino de um conjunto de alertas. Lança erro se não conseguir entregar. */
export interface NotificationChannel {
  readonly timing: ChannelTiming;
  deliver(delivery: Delivery): Promise<void>;
}
export const NOTIFICATION_CHANNELS = Symbol('NOTIFICATION_CHANNELS');
