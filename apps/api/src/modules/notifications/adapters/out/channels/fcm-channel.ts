import type {
  Delivery,
  NotificationChannel,
} from '../../../application/ports/notification-channel.js';
import type { NotificationsLogger } from '../../../application/ports/notifications-logger.js';
import type {
  FcmGateway,
  PushDeviceRepository,
} from '../../../application/ports/push-devices.js';
import type { PushMessage } from '../../../application/ports/push-gateway.js';
import { allowsPush, type Notification } from '../../../domain/notification.js';

// O FCM só aceita textos nos dados e limita a mensagem a 4 KB.
const toMessage = (n: Notification): PushMessage => ({
  title: n.title,
  body: n.body,
  tag: `notification:${n.id}`,
  data: {
    id: n.id,
    type: n.type,
    ...(n.productId && { productId: n.productId }),
    url: '/notificacoes',
  },
});

export class FcmChannel implements NotificationChannel {
  readonly timing = 'after_commit';

  constructor(
    private readonly devices: PushDeviceRepository,
    private readonly gateway: FcmGateway,
    private readonly logger: NotificationsLogger,
  ) {}

  async deliver({ recipient, notifications, now }: Delivery): Promise<void> {
    if (!this.gateway.available) return;
    const { userId, preferences } = recipient;
    const messages = notifications
      .filter((n) => allowsPush(preferences, n.type, now))
      .map(toMessage);
    if (!messages.length) return;

    await Promise.all(
      (await this.devices.list(userId)).map(async (token) => {
        for (const message of messages) {
          const result = await this.gateway.send(token, message);
          if (result.status === 'expired') {
            await this.devices.remove(userId, token);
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
