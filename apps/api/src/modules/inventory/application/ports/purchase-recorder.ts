/** Gasto derivado de uma entrada confirmada. */
export interface PurchaseToRecord {
  readonly userId: string;
  readonly intakeId: string;
  readonly storeName: string | null;
  readonly purchasedAt: Date;
  readonly total: number;
  readonly lines: readonly {
    readonly productId: string | null;
    readonly name: string;
    readonly quantity: number;
    readonly unit: string;
    readonly unitPrice: number;
    readonly total: number;
    readonly category: string;
  }[];
}

export interface RecordedPurchase {
  readonly id: string;
  readonly totalAmount: number;
  readonly storeName: string | null;
  readonly purchasedAt: Date;
}

/** Grava o gasto dentro da unidade de trabalho corrente. */
export interface PurchaseRecorder {
  record(purchase: PurchaseToRecord): Promise<RecordedPurchase>;
}
export const PURCHASE_RECORDER = Symbol('PURCHASE_RECORDER');
