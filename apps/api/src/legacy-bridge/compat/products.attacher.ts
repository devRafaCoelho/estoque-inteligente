import { Injectable } from '@nestjs/common';
import type { HouseholdDataAttacher } from '../../modules/household/household-data.attacher.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

/** Transitório até o módulo `catalog` (spec 007). */
@Injectable()
export class CompatProductsAttacher implements HouseholdDataAttacher {
  constructor(private readonly db: TransactionRunner) {}

  async attachSoloData(userId: string, householdId: string): Promise<void> {
    await this.db.client.product.updateMany({
      where: { userId, householdId: null, deletedAt: null },
      data: { householdId, updatedAt: new Date() },
    });
  }
}
