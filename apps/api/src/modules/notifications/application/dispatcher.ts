import type {
  ChannelTiming,
  Delivery,
  NotificationChannel,
} from './ports/notification-channel.js';
import {
  reasonOf,
  type NotificationsLogger,
} from './ports/notifications-logger.js';
import type { UnitOfWork } from './ports/unit-of-work.js';

/** Entrega alertas pelos canais de cada momento. */
export class Dispatcher {
  constructor(
    private readonly channels: readonly NotificationChannel[],
    private readonly uow: UnitOfWork,
    private readonly logger: NotificationsLogger,
  ) {}

  /** Chamar dentro da unidade de trabalho. */
  async publish(delivery: Delivery): Promise<void> {
    if (!delivery.notifications.length) return;
    for (const channel of this.at('immediate')) await channel.deliver(delivery);
    const later = this.at('after_commit');
    if (!later.length) return;
    this.uow.afterCommit(async () => {
      for (const channel of later) {
        try {
          await channel.deliver(delivery);
        } catch (error) {
          this.logger.deliveryFailed({
            userId: delivery.recipient.userId,
            reason: reasonOf(error),
          });
        }
      }
    });
  }

  async digest(delivery: Delivery): Promise<void> {
    for (const channel of this.at('digest')) await channel.deliver(delivery);
  }

  private at(timing: ChannelTiming) {
    return this.channels.filter((c) => c.timing === timing);
  }
}
