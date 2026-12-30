import { Money } from './money.js';
import type { ProductCategory, Quantity } from './quantity.js';

export interface IntakeConfirmedItem {
  readonly itemId: string;
  readonly productId: string | null;
  readonly name: string;
  readonly quantity: Quantity;
  readonly category: ProductCategory;
  readonly unitPrice: Money | null;
  readonly total: Money | null;
}

export interface IntakeConfirmed {
  readonly type: 'IntakeConfirmed';
  readonly intakeId: string;
  readonly userId: string;
  readonly householdId: string | null;
  readonly storeName: string | null;
  readonly purchasedAt: Date;
  readonly occurredAt: Date;
  readonly items: readonly IntakeConfirmedItem[];
}

export interface StockOutConfirmedItem {
  /** Nulo nos atalhos de baixa. */
  readonly itemId: string | null;
  readonly productId: string;
  readonly name: string;
  /** Quantidade que saiu de fato, na unidade do produto. */
  readonly quantity: Quantity;
}

export interface StockOutConfirmed {
  readonly type: 'StockOutConfirmed';
  /** Nulo nos atalhos de baixa (ADR-0028). */
  readonly stockOutId: string | null;
  readonly userId: string;
  readonly householdId: string | null;
  readonly occurredAt: Date;
  readonly items: readonly StockOutConfirmedItem[];
}

export interface PurchaseLine extends IntakeConfirmedItem {
  readonly unitPrice: Money;
  readonly total: Money;
}

export interface IntakePurchase {
  readonly intakeId: string;
  readonly userId: string;
  readonly storeName: string | null;
  readonly purchasedAt: Date;
  readonly total: Money;
  readonly lines: readonly PurchaseLine[];
}

/** Gasto de uma entrada confirmada: só itens com preço. */
export function purchaseOf(event: IntakeConfirmed): IntakePurchase | null {
  const lines = event.items.flatMap((item): PurchaseLine[] =>
    item.unitPrice && item.total
      ? [{ ...item, unitPrice: item.unitPrice, total: item.total }]
      : [],
  );
  if (!lines.length) return null;
  return {
    intakeId: event.intakeId,
    userId: event.userId,
    storeName: event.storeName,
    purchasedAt: event.purchasedAt,
    total: lines.reduce((sum, line) => sum.add(line.total), Money.zero()),
    lines,
  };
}
