import { Injectable } from '@nestjs/common';
import type { PushSubscriptionsReader } from '../../modules/account/push-subscriptions.reader.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

/** Transitório até o módulo `notifications` (Etapa 6). */
@Injectable()
export class CompatPushSubscriptionsReader implements PushSubscriptionsReader {
  constructor(private readonly db: TransactionRunner) {}

  async hasAny(userId: string): Promise<boolean> {
    const found = await this.db.client.pushSubscription.findFirst({
      where: { userId },
      select: { id: true },
    });
    return found !== null;
  }
}
