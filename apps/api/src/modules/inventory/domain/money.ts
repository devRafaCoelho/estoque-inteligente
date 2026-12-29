import { InvalidMoneyError } from './errors.js';
import { fromFixedPoint, toFixedPoint, type Quantity } from './quantity.js';

const PLACES = 2;
/** Capacidade das colunas `NUMERIC(12, 2)`. */
export const MAX_CENTS = 999_999_999_999;

/** Valor não negativo em reais, guardado em centavos inteiros. */
export class Money {
  readonly currency = 'BRL';

  private constructor(readonly cents: number) {
    Object.freeze(this);
  }

  static of(amount: number): Money {
    if (!Number.isFinite(amount)) throw new InvalidMoneyError();
    if (amount < 0) {
      throw new InvalidMoneyError('O valor não pode ser negativo');
    }
    return Money.fromCents(toFixedPoint(amount, PLACES));
  }

  static fromCents(cents: number): Money {
    if (!Number.isInteger(cents)) throw new InvalidMoneyError();
    if (cents < 0) {
      throw new InvalidMoneyError('O valor não pode ser negativo');
    }
    if (cents > MAX_CENTS) {
      throw new InvalidMoneyError('Valor acima do limite');
    }
    return new Money(cents);
  }

  static zero(): Money {
    return new Money(0);
  }

  get amount(): number {
    return this.cents / 100;
  }

  add(other: Money): Money {
    return Money.fromCents(this.cents + other.cents);
  }

  /** Total de uma quantidade, arredondado com meio centavo para cima. */
  multiply(quantity: Quantity): Money {
    // O produto pode passar de `Number.MAX_SAFE_INTEGER`.
    const scaled = BigInt(this.cents) * BigInt(quantity.thousandths);
    return Money.fromCents(Number((scaled + 500n) / 1000n));
  }

  equals(other: Money): boolean {
    return this.cents === other.cents;
  }

  toDecimalString(): string {
    return fromFixedPoint(this.cents, PLACES);
  }
}
