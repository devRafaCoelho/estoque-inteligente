import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import type { PushSubscriptionRepository } from '../../../application/ports/push-subscription-repository.js';
import type { PushSubscription } from '../../../domain/notification.js';

export class PrismaPushSubscriptionRepository implements PushSubscriptionRepository {
  constructor(private readonly db: TransactionRunner) {}

  async list(userId: string): Promise<PushSubscription[]> {
    const rows = await this.db.client.pushSubscription.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => ({
      endpoint: r.endpoint,
      p256dh: r.p256dhKey,
      auth: r.authKey,
    }));
  }

  count(userId: string): Promise<number> {
    return this.db.client.pushSubscription.count({ where: { userId } });
  }

  async save(
    userId: string,
    { endpoint, p256dh, auth }: PushSubscription,
    userAgent: string | null,
  ): Promise<void> {
    const data = {
      userId,
      p256dhKey: p256dh,
      authKey: auth,
      userAgent: userAgent?.slice(0, 500) || null,
      lastSeenAt: new Date(),
    };
    await this.db.client.pushSubscription.upsert({
      where: { endpoint },
      create: { endpoint, ...data },
      update: data,
    });
  }

  async remove(userId: string, endpoint: string): Promise<void> {
    await this.db.client.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
  }

  async deleteAll(userId: string): Promise<void> {
    await this.db.client.pushSubscription.deleteMany({ where: { userId } });
  }
}
