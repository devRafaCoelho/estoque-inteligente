import type { PreferencesUpdateRequest } from '@estoque/contracts';
import { Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import type { PreferencesRow } from './account.mapper.js';
import { textToTime } from './normalize.js';

@Injectable()
export class PreferencesRepository {
  constructor(private readonly db: TransactionRunner) {}

  async createDefaults(userId: string): Promise<void> {
    await this.db.client.userPreferences.createMany({
      data: { userId },
      skipDuplicates: true,
    });
  }

  findByUser(userId: string): Promise<PreferencesRow | null> {
    return this.db.client.userPreferences.findUnique({ where: { userId } });
  }

  async setPushEnabled(userId: string, pushEnabled: boolean): Promise<void> {
    await this.db.client.userPreferences.upsert({
      where: { userId },
      create: { userId, pushEnabled },
      update: { pushEnabled },
    });
  }

  /**
   * Troca a data do último digest só se ela ainda for `from`. O legado
   * gravava microssegundos, então a comparação é em milissegundos.
   */
  async swapDigestAt(
    userId: string,
    from: Date | null,
    to: Date | null,
  ): Promise<boolean> {
    const changed = await this.db.client.$executeRaw`
      UPDATE user_preferences SET last_email_digest_at = ${to}::timestamptz
      WHERE user_id = ${userId}::uuid
        AND date_trunc('milliseconds', last_email_digest_at)
          IS NOT DISTINCT FROM ${from}::timestamptz`;
    return changed === 1;
  }

  update(
    userId: string,
    changes: PreferencesUpdateRequest,
  ): Promise<PreferencesRow> {
    const { quietHoursStart, quietHoursEnd, ...rest } = changes;
    return this.db.client.userPreferences.update({
      where: { userId },
      data: {
        ...rest,
        quietHoursStart: quietHoursStart && textToTime(quietHoursStart),
        quietHoursEnd: quietHoursEnd && textToTime(quietHoursEnd),
      },
    });
  }
}
