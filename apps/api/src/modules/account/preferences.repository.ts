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
