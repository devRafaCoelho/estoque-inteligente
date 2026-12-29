import type { ProductMovement, StockUnit } from '@estoque/contracts';
import { Injectable } from '@nestjs/common';
import type { ProductStock } from '../../modules/catalog/catalog.collaborators.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import {
  scopeSql,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';

/** Transitório até o módulo `inventory` (Etapa 4). */
@Injectable()
export class CompatProductStock implements ProductStock {
  constructor(private readonly db: TransactionRunner) {}

  async recordInitial(
    scope: HouseholdScope,
    product: { id: string; unit: StockUnit },
    quantity: number,
  ): Promise<void> {
    // Usa o valor já arredondado pela coluna.
    const [stored] = await this.db.client.$queryRaw<{ quantity: string }[]>`
      UPDATE products SET quantity = ${quantity}::numeric, last_purchased_at = NOW()
      WHERE id = ${product.id}::uuid AND ${scopeSql(scope)}
        AND ROUND(${quantity}::numeric, 3) > 0
      RETURNING quantity::text`;
    if (!stored) return;
    await this.db.client.stockMovement.create({
      data: {
        userId: scope.userId,
        productId: product.id,
        type: 'in',
        quantity: stored.quantity,
        unit: product.unit,
        quantityBefore: 0,
        quantityAfter: stored.quantity,
        note: 'Cadastro inicial',
      },
    });
  }

  async correct(
    scope: HouseholdScope,
    productId: string,
    quantity: number,
  ): Promise<void> {
    await this.db.client.$executeRaw`
      UPDATE products SET quantity = ${quantity}::numeric
      WHERE id = ${productId}::uuid AND ${scopeSql(scope)}
        AND quantity <> ROUND(${quantity}::numeric, 3)`;
  }

  async recentMovements(
    scope: HouseholdScope,
    productId: string,
  ): Promise<ProductMovement[]> {
    // Filtrado pela pessoa, como no legado (decisão 7 do design da spec 007).
    const rows = await this.db.client.stockMovement.findMany({
      where: { userId: scope.userId, productId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      quantity: row.quantity.toNumber(),
      unit: row.unit,
      quantityBefore: row.quantityBefore.toNumber(),
      quantityAfter: row.quantityAfter.toNumber(),
      note: row.note || null,
      createdAt: row.createdAt.toISOString(),
    }));
  }
}
