import { Injectable } from '@nestjs/common';
import type { HouseholdDataAttacher } from '../../modules/household/household-data.attacher.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

/** Transitório até o módulo `shopping` (Etapa 5). */
@Injectable()
export class CompatShoppingListsAttacher implements HouseholdDataAttacher {
  constructor(private readonly db: TransactionRunner) {}

  async attachSoloData(userId: string, householdId: string): Promise<void> {
    await this.db.client.shoppingList.updateMany({
      where: { userId, householdId: null },
      data: { householdId, updatedAt: new Date() },
    });
  }
}
