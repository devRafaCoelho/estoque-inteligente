import type { AccountDirectoryService } from '../../../account/account-directory.service.js';
import type { Recipients } from '../../application/ports/recipients.js';
import type { Recipient } from '../../domain/notification.js';
import { NudgeWindow } from '../../domain/nudge-window.js';
import { QuietHours } from '../../domain/quiet-hours.js';

export class AccountRecipients implements Recipients {
  constructor(private readonly accounts: AccountDirectoryService) {}

  async find(userId: string): Promise<Recipient | null> {
    const found = await this.accounts.notificationRecipient(userId);
    if (!found) return null;
    const { account, preferences: p, lastDigestAt } = found;
    return {
      userId: account.id,
      email: account.email,
      firstName: account.firstName,
      preferences: {
        lowStock: p.notifyLowStock,
        outOfStock: p.notifyOutOfStock,
        repurchase: p.notifyRepurchase,
        consumptionNudge: p.notifyConsumptionNudge,
        emailDigest: p.notifyEmailDigest,
        pushEnabled: p.pushEnabled,
        nudgeWindow: NudgeWindow.of(p.consumptionNudgeDays),
        quietHours: QuietHours.of({
          enabled: p.quietHoursEnabled,
          start: p.quietHoursStart,
          end: p.quietHoursEnd,
          timeZone: p.quietHoursTimezone,
        }),
        lastDigestAt,
      },
    };
  }

  activeIds() {
    return this.accounts.activeIds();
  }

  digestIds() {
    return this.accounts.digestSubscriberIds();
  }

  setPushEnabled(userId: string, enabled: boolean) {
    return this.accounts.setPushEnabled(userId, enabled);
  }

  claimDigest(userId: string, previous: Date | null, at: Date) {
    return this.accounts.swapDigestAt(userId, previous, at);
  }

  async releaseDigest(userId: string, claimed: Date, previous: Date | null) {
    await this.accounts.swapDigestAt(userId, claimed, previous);
  }
}
