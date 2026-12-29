import { Injectable } from '@nestjs/common';
import type { ProductListCleanup } from '../../modules/catalog/catalog.collaborators.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

/** Transitório até o módulo `shopping` (Etapa 5). */
@Injectable()
export class CompatProductListCleanup implements ProductListCleanup {
  constructor(private readonly db: TransactionRunner) {}

  async removeProduct(productId: string): Promise<void> {
    await this.db.client.shoppingListItem.deleteMany({ where: { productId } });
  }
}
