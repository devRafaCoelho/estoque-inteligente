import type { RecentAlert } from '../../domain/alerts.js';
import type { Notification } from '../../domain/notification.js';

export interface NotificationQuery {
  unreadOnly: boolean;
  limit: number;
  cursor?: string;
}

export interface NotificationPage {
  notifications: Notification[];
  nextCursor: string | null;
}

/** Toda consulta é restrita às notificações da própria pessoa. */
export interface NotificationRepository {
  /** Serializa as avaliações da pessoa até o fim da unidade de trabalho. */
  lock(userId: string): Promise<void>;
  recent(userId: string, since: Date): Promise<RecentAlert[]>;
  /** Grava todas de uma vez. */
  addMany(notifications: readonly Notification[]): Promise<void>;
  /** Mais recentes primeiro. Recusa um cursor inválido. */
  list(userId: string, query: NotificationQuery): Promise<NotificationPage>;
  countUnread(userId: string): Promise<number>;
  /** Preserva a data da primeira leitura. */
  markRead(userId: string, id: string, now: Date): Promise<Notification | null>;
  markAllRead(userId: string, now: Date): Promise<number>;
  deleteAll(userId: string): Promise<void>;
}
export const NOTIFICATION_REPOSITORY = Symbol('NOTIFICATION_REPOSITORY');
