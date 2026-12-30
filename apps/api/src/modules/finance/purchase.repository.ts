import type { ProductCategory, StockUnit } from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';

export interface NewPurchaseLine {
  productId: string | null;
  name: string;
  quantity: number;
  unit: StockUnit;
  category: ProductCategory;
  unitPriceCents: number;
  totalCents: number;
}

export interface NewPurchase {
  id: string;
  userId: string;
  intakeId: string;
  storeName: string | null;
  purchasedAt: string;
  totalCents: number;
  lines: readonly NewPurchaseLine[];
}

const money = (cents: number) => Prisma.sql`(${cents}::numeric / 100)`;

@Injectable()
export class PurchaseRepository {
  constructor(
    @Inject(TransactionRunner) private readonly db: TransactionRunner,
  ) {}

  /** Grava uma única vez. Devolve `false` se o gasto já existia. */
  async createOnce(purchase: NewPurchase): Promise<boolean> {
    const client = this.db.client;
    // As subconsultas toleram referências apagadas antes da entrega.
    const created = await client.$executeRaw`
      INSERT INTO purchases (id, user_id, intake_id, store_name, purchased_at, total_amount)
      VALUES (
        ${purchase.id}::uuid,
        ${purchase.userId}::uuid,
        (SELECT id FROM stock_intakes WHERE id = ${purchase.intakeId}::uuid),
        ${purchase.storeName},
        ${purchase.purchasedAt}::timestamptz,
        ${money(purchase.totalCents)})
      ON CONFLICT DO NOTHING`;
    if (!created) return false;
    const rows = purchase.lines.map(
      (l) => Prisma.sql`(
        ${purchase.id}::uuid,
        (SELECT id FROM products WHERE id = ${l.productId}::uuid),
        ${l.name},
        ${l.quantity}::numeric,
        ${l.unit}::stock_unit,
        ${money(l.unitPriceCents)},
        ${money(l.totalCents)},
        ${l.category}::product_category)`,
    );
    await client.$executeRaw`
      INSERT INTO purchase_items
        (purchase_id, product_id, name, quantity, unit, unit_price, line_total, category)
      VALUES ${Prisma.join(rows)}`;
    return true;
  }
}
