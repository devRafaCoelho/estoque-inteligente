import { StockProductNotFoundError } from '../../domain/errors.js';
import type { Quantity } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';
import type { StockBalance, StockChange } from '../../domain/stock-balance.js';
import type { LedgerContext, StockLedger } from '../ports/stock-ledger.js';
import type { UnitOfWork } from '../ports/unit-of-work.js';
import type { EstimateConsumption } from './estimate-consumption.js';

export type StockOperation = { readonly productId: string } & (
  | { readonly kind: 'increase'; readonly quantity: Quantity }
  | {
      readonly kind: 'decrease';
      readonly quantity: Quantity;
      readonly allowZero?: boolean;
      readonly itemName?: string;
    }
  | { readonly kind: 'empty' }
  | { readonly kind: 'correct'; readonly quantity: Quantity }
);

/** Decide a variação, acomodando unidades diferentes como o legado. */
function decide(balance: StockBalance, op: StockOperation): StockChange {
  switch (op.kind) {
    case 'increase':
      return balance.relabel(op.quantity.unit).increase(op.quantity);
    case 'decrease':
      return balance.decrease(op.quantity.relabel(balance.unit), {
        allowZero: op.allowZero,
        itemName: op.itemName,
      });
    case 'empty':
      return balance.empty();
    case 'correct':
      return balance.correct(op.quantity.relabel(balance.unit));
  }
}

export class ApplyStockChanges {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly ledger: StockLedger,
    private readonly estimates: EstimateConsumption,
  ) {}

  /** Aplica as operações em sequência, tudo ou nada. */
  execute(
    scope: InventoryScope,
    operations: readonly StockOperation[],
    context: LedgerContext,
  ): Promise<StockChange[]> {
    if (!operations.length) return Promise.resolve([]);
    return this.uow.run(async () => {
      const balances = await this.ledger.lock(
        scope,
        operations.map((op) => op.productId),
      );
      const changes = operations.map((op) => {
        const balance = balances.get(op.productId);
        if (!balance) {
          throw new StockProductNotFoundError(
            op.productId,
            op.kind === 'decrease' ? op.itemName : undefined,
          );
        }
        const change = decide(balance, op);
        balances.set(op.productId, change.balance);
        return change;
      });

      await this.record(scope, changes, context);
      return changes;
    });
  }

  /** Grava variações já decididas sobre saldos travados nesta transação. */
  async record(
    scope: InventoryScope,
    changes: readonly StockChange[],
    context: LedgerContext,
  ): Promise<void> {
    await this.ledger.save(scope, changes, context);
    await this.estimates.refresh(
      scope,
      changes.flatMap(({ movement }) =>
        movement?.type === 'out' ? [movement.productId] : [],
      ),
    );
  }
}
