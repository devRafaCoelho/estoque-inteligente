import { NotificationNotFoundError } from '../../domain/errors.js';
import type { Notification } from '../../domain/notification.js';
import type { Clock } from '../ports/clock.js';
import type {
  NotificationPage,
  NotificationQuery,
  NotificationRepository,
} from '../ports/notification-repository.js';
import type { EvaluateAlerts } from './evaluate-alerts.js';

export class ListNotifications {
  constructor(
    private readonly alerts: EvaluateAlerts,
    private readonly notifications: NotificationRepository,
  ) {}

  async execute(
    userId: string,
    query: NotificationQuery,
  ): Promise<NotificationPage & { unreadCount: number }> {
    // Páginas seguintes continuam a mesma leitura.
    if (query.cursor === undefined) await this.alerts.refresh(userId);
    const [page, unreadCount] = await Promise.all([
      this.notifications.list(userId, query),
      this.notifications.countUnread(userId),
    ]);
    return { ...page, unreadCount };
  }
}

export class CountUnread {
  constructor(
    private readonly alerts: EvaluateAlerts,
    private readonly notifications: NotificationRepository,
  ) {}

  async execute(userId: string): Promise<number> {
    await this.alerts.refresh(userId);
    return this.notifications.countUnread(userId);
  }
}

export class MarkNotificationRead {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string, id: string): Promise<Notification> {
    const found = await this.notifications.markRead(
      userId,
      id,
      this.clock.now(),
    );
    if (!found) throw new NotificationNotFoundError();
    return found;
  }
}

export class MarkAllNotificationsRead {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly clock: Clock,
  ) {}

  execute(userId: string): Promise<number> {
    return this.notifications.markAllRead(userId, this.clock.now());
  }
}
