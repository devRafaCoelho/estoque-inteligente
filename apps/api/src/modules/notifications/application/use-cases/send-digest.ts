import {
  DIGEST_LIMIT,
  digestBlock,
  selectDigest,
  type DigestBlock,
} from '../../domain/digest.js';
import type { Dispatcher } from '../dispatcher.js';
import type { Clock } from '../ports/clock.js';
import type { NotificationRepository } from '../ports/notification-repository.js';
import type { Recipients } from '../ports/recipients.js';

export type DigestOutcome =
  | { sent: true; count: number }
  | { sent: false; reason: DigestBlock | 'empty' | 'claimed' };

export class SendDigest {
  constructor(
    private readonly recipients: Recipients,
    private readonly notifications: NotificationRepository,
    private readonly dispatcher: Dispatcher,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string): Promise<DigestOutcome> {
    const recipient = await this.recipients.find(userId);
    if (!recipient) return { sent: false, reason: 'disabled' };
    const now = this.clock.now();
    const block = digestBlock(recipient.preferences, now);
    if (block) return { sent: false, reason: block };

    const previous = recipient.preferences.lastDigestAt;
    const page = await this.notifications.list(userId, {
      unreadOnly: true,
      limit: DIGEST_LIMIT,
    });
    const notifications = selectDigest(page.notifications, previous);
    if (!notifications.length) return { sent: false, reason: 'empty' };

    if (!(await this.recipients.claimDigest(userId, previous, now))) {
      return { sent: false, reason: 'claimed' };
    }
    try {
      await this.dispatcher.digest({ recipient, notifications, now });
    } catch (error) {
      await this.recipients.releaseDigest(userId, now, previous);
      throw error;
    }
    return { sent: true, count: notifications.length };
  }
}
