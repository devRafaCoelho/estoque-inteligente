import type { PushSubscription } from '../../domain/notification.js';

export interface PushSubscriptionRepository {
  list(userId: string): Promise<PushSubscription[]>;
  count(userId: string): Promise<number>;
  /** O mesmo navegador passa a pertencer a quem se inscreveu por último. */
  save(
    userId: string,
    subscription: PushSubscription,
    userAgent: string | null,
  ): Promise<void>;
  remove(userId: string, endpoint: string): Promise<void>;
  deleteAll(userId: string): Promise<void>;
}
export const PUSH_SUBSCRIPTION_REPOSITORY = Symbol(
  'PUSH_SUBSCRIPTION_REPOSITORY',
);
