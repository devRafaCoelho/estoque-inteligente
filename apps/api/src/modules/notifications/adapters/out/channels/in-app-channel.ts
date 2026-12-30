import type {
  Delivery,
  NotificationChannel,
} from '../../../application/ports/notification-channel.js';
import type { NotificationRepository } from '../../../application/ports/notification-repository.js';

/** Caixa de alertas do app. */
export class InAppChannel implements NotificationChannel {
  readonly timing = 'immediate';

  constructor(private readonly notifications: NotificationRepository) {}

  deliver({ notifications }: Delivery): Promise<void> {
    return this.notifications.addMany(notifications);
  }
}
