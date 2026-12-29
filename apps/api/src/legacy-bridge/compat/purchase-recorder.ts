import { Injectable } from '@nestjs/common';
import type {
  ProductCategory,
  StockUnit,
} from '../../generated/prisma/client.js';
import type {
  PurchaseRecorder,
  PurchaseToRecord,
  RecordedPurchase,
} from '../../modules/inventory/application/ports/purchase-recorder.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

/** Transitório até o outbox da Etapa 5 (ADR-0025). */
@Injectable()
export class CompatPurchaseRecorder implements PurchaseRecorder {
  constructor(private readonly db: TransactionRunner) {}

  async record(purchase: PurchaseToRecord): Promise<RecordedPurchase> {
    const row = await this.db.client.purchase.create({
      data: {
        userId: purchase.userId,
        intakeId: purchase.intakeId,
        storeName: purchase.storeName,
        purchasedAt: purchase.purchasedAt,
        totalAmount: purchase.total,
        purchaseItems: {
          createMany: {
            data: purchase.lines.map((line) => ({
              productId: line.productId,
              name: line.name,
              quantity: line.quantity,
              unit: line.unit as StockUnit,
              unitPrice: line.unitPrice,
              lineTotal: line.total,
              category: line.category as ProductCategory,
            })),
          },
        },
      },
    });
    return {
      id: row.id,
      totalAmount: row.totalAmount.toNumber(),
      storeName: row.storeName,
      purchasedAt: row.purchasedAt,
    };
  }
}
