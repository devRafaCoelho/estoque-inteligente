import type {
  Delivery,
  NotificationChannel,
} from '../../../application/ports/notification-channel.js';
import type { NotificationsLogger } from '../../../application/ports/notifications-logger.js';
import type {
  PushGateway,
  PushMessage,
} from '../../../application/ports/push-gateway.js';
import type { PushSubscriptionRepository } from '../../../application/ports/push-subscription-repository.js';
import { allowsPush, type Notification } from '../../../domain/notification.js';

const toMessage = (n: Notification): PushMessage => ({
  title: n.title,
  body: n.body,
  tag: `notification:${n.id}`,
  data: {
    id: n.id,
    type: n.type,
    productId: n.productId,
    payload: n.payload,
    url: '/notificacoes',
  },
});

export class WebPushChannel implements NotificationChannel {
  readonly timing = 'after_commit';

  constructor(
    private readonly subscriptions: PushSubscriptionRepository,
    private readonly gateway: PushGateway,
    private readonly logger: NotificationsLogger,
  ) {}

  async deliver({ recipient, notifications, now }: Delivery): Promise<void> {
    if (this.gateway.publicKey === null) return;
    const { userId, preferences } = recipient;
    const messages = notifications
      .filter((n) => allowsPush(preferences, n.type, now))
      .map(toMessage);
    if (!messages.length) return;

    await Promise.all(
      (await this.subscriptions.list(userId)).map(async (subscription) => {
        for (const message of messages) {
          const result = await this.gateway.send(subscription, message);
          if (result.status === 'expired') {
            await this.subscriptions.remove(userId, subscription.endpoint);
            return;
          }
          if (result.status === 'failed') {
            // O serviço está com problema; os demais alertas ficam no app.
            this.logger.pushFailed({ userId, code: result.code });
            return;
          }
        }
      }),
    );
  }
}
