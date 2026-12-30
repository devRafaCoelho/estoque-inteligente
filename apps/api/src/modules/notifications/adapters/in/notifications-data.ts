import type { AccountDeletionHook } from '../../../account/account-deletion.hook.js';
import type { PushSubscriptionsReader } from '../../../account/push-subscriptions.reader.js';
import type { NotificationRepository } from '../../application/ports/notification-repository.js';
import type { PushDeviceRepository } from '../../application/ports/push-devices.js';
import type { PushSubscriptionRepository } from '../../application/ports/push-subscription-repository.js';

/** O que `account` precisa das notificações. */
export class NotificationsData
  implements PushSubscriptionsReader, AccountDeletionHook
{
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly subscriptions: PushSubscriptionRepository,
    private readonly devices: PushDeviceRepository,
  ) {}

  async hasAny(userId: string): Promise<boolean> {
    return (
      (await this.subscriptions.count(userId)) > 0 ||
      (await this.devices.count(userId)) > 0
    );
  }

  /** O lock impede que uma avaliação em curso recrie alertas. */
  async beforeDelete(userId: string): Promise<void> {
    await this.notifications.lock(userId);
    await this.subscriptions.deleteAll(userId);
    await this.devices.deleteAll(userId);
    await this.notifications.deleteAll(userId);
  }
}
