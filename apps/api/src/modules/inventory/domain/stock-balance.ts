import { InsufficientStockError } from './errors.js';
import { Quantity, type StockUnit } from './quantity.js';

export type MovementType = 'in' | 'out';

/** Origem registrada na auditoria de saldo. */
export type AuditOrigin =
  | 'initial'
  | 'correction'
  | 'intake'
  | 'stock_out'
  | 'quick_consume'
  | 'quick_mark_out';

export interface StockMovement {
  readonly productId: string;
  readonly type: MovementType;
  readonly quantity: Quantity;
  readonly before: Quantity;
  readonly after: Quantity;
}

/** Variação decidida pelo domínio. Só a correção dispensa movimentação. */
export interface StockChange {
  readonly balance: StockBalance;
  readonly before: Quantity;
  readonly movement: StockMovement | null;
}

export interface DecreaseOptions {
  /** Autoriza zerar o produto quando a saída passa do saldo. */
  allowZero?: boolean;
  itemName?: string;
}

/** Saldo de um produto. Cada operação devolve um novo saldo. */
export class StockBalance {
  private constructor(
    readonly productId: string,
    readonly quantity: Quantity,
  ) {
    Object.freeze(this);
  }

  static of(productId: string, quantity: Quantity): StockBalance {
    return new StockBalance(productId, quantity);
  }

  get unit(): StockUnit {
    return this.quantity.unit;
  }

  /** Na entrada, o produto adota a unidade do item, como no legado. */
  relabel(unit: StockUnit): StockBalance {
    return unit === this.unit
      ? this
      : new StockBalance(this.productId, this.quantity.relabel(unit));
  }

  increase(amount: Quantity): StockChange {
    amount.requirePositive();
    return this.move('in', amount, this.quantity.add(amount));
  }

  decrease(
    amount: Quantity,
    { allowZero = false, itemName }: DecreaseOptions = {},
  ): StockChange {
    amount.requirePositive();
    if (!amount.isGreaterThan(this.quantity)) {
      return this.move('out', amount, this.quantity.subtract(amount));
    }
    if (!allowZero) {
      throw new InsufficientStockError(
        this.productId,
        amount.value,
        this.quantity.value,
        itemName,
      );
    }
    return this.empty();
  }

  empty(): StockChange {
    if (this.quantity.isZero) return this.unchanged();
    return this.move('out', this.quantity, Quantity.zero(this.unit));
  }

  /** Correção sem movimentação, permitida pelo ADR-0023. */
  correct(target: Quantity): StockChange {
    if (target.equals(this.quantity)) return this.unchanged();
    return Object.freeze({
      balance: new StockBalance(this.productId, target),
      before: this.quantity,
      movement: null,
    });
  }

  private unchanged(): StockChange {
    return Object.freeze({
      balance: this,
      before: this.quantity,
      movement: null,
    });
  }

  private move(
    type: MovementType,
    quantity: Quantity,
    after: Quantity,
  ): StockChange {
    return Object.freeze({
      balance: new StockBalance(this.productId, after),
      before: this.quantity,
      movement: Object.freeze({
        productId: this.productId,
        type,
        quantity,
        before: this.quantity,
        after,
      }),
    });
  }
}
