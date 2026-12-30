import { RecipientNotFoundError } from '../../domain/errors.js';
import type { PushSubscription } from '../../domain/notification.js';
import type {
  FcmGateway,
  PushDeviceRepository,
} from '../ports/push-devices.js';
import type { PushGateway } from '../ports/push-gateway.js';
import type { PushSubscriptionRepository } from '../ports/push-subscription-repository.js';
import type { Recipients } from '../ports/recipients.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';

export interface PushConfig {
  supported: boolean;
  vapidPublicKey: string;
  fcmSupported: boolean;
  pushEnabled: boolean;
  subscriptions: number;
}

/** Inscrições de push da pessoa. O push fica ligado enquanto houver alguma. */
export class ManagePushSubscriptions {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly recipients: Recipients,
    private readonly subscriptions: PushSubscriptionRepository,
    private readonly gateway: PushGateway,
    private readonly devices: PushDeviceRepository,
    private readonly fcm: FcmGateway,
  ) {}

  async config(userId: string): Promise<PushConfig> {
    const recipient = await this.recipients.find(userId);
    if (!recipient) throw new RecipientNotFoundError();
    const count = await this.count(userId);
    if (count > 0 && !recipient.preferences.pushEnabled) {
      await this.recipients.setPushEnabled(userId, true);
    }
    return this.view(count);
  }

  async subscribe(
    userId: string,
    subscription: PushSubscription,
    userAgent: string | null,
  ): Promise<PushConfig> {
    return this.change(userId, () =>
      this.subscriptions.save(userId, subscription, userAgent),
    );
  }

  async unsubscribe(userId: string, endpoint: string): Promise<PushConfig> {
    return this.change(userId, () =>
      this.subscriptions.remove(userId, endpoint),
    );
  }

  async registerDevice(userId: string, token: string): Promise<PushConfig> {
    return this.change(userId, () => this.devices.save(userId, token));
  }

  async removeDevice(userId: string, token: string): Promise<PushConfig> {
    return this.change(userId, () => this.devices.remove(userId, token));
  }

  private async count(userId: string): Promise<number> {
    return (
      (await this.subscriptions.count(userId)) +
      (await this.devices.count(userId))
    );
  }

  private async change(
    userId: string,
    work: () => Promise<void>,
  ): Promise<PushConfig> {
    const count = await this.uow.run(async () => {
      if (!(await this.recipients.find(userId))) {
        throw new RecipientNotFoundError();
      }
      await work();
      const total = await this.count(userId);
      await this.recipients.setPushEnabled(userId, total > 0);
      return total;
    });
    return this.view(count);
  }

  private view(subscriptions: number): PushConfig {
    const key = this.gateway.publicKey;
    return {
      supported: key !== null,
      vapidPublicKey: key ?? '',
      fcmSupported: this.fcm.available,
      pushEnabled: subscriptions > 0,
      subscriptions,
    };
  }
}
