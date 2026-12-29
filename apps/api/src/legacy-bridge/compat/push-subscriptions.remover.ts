import { Injectable } from '@nestjs/common';
import type { AccountDeletionHook } from '../../modules/account/account-deletion.hook.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

/** Transitório até o módulo `notifications` (Etapa 6). */
@Injectable()
export class CompatPushSubscriptionsRemover implements AccountDeletionHook {
  constructor(private readonly db: TransactionRunner) {}

  async beforeDelete(userId: string): Promise<void> {
    await this.db.client.pushSubscription.deleteMany({ where: { userId } });
  }
}
