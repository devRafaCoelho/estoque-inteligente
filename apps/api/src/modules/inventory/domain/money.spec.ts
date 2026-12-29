import { describe, expect, it } from 'vitest';
import { InvalidMoneyError } from './errors.js';
import { Money } from './money.js';
import { Quantity } from './quantity.js';

describe('Money', () => {
  it('computes an exact total [CA-02]', () => {
    const total = Money.of(0.1).multiply(Quantity.of(3, 'un'));

    expect(total.amount).toBe(0.3);
    expect(total.cents).toBe(30);
    expect(total.currency).toBe('BRL');
  });

  it('rounds half a cent up [CA-02]', () => {
    const total = Money.of(2.01).multiply(Quantity.of(0.5, 'kg'));

    expect(total.amount).toBe(1.01);
    expect(Money.of(1.005).amount).toBe(1.01);
    expect(Money.of(1).multiply(Quantity.of(0.004, 'kg')).cents).toBe(0);
  });

  it('adds amounts without floating point errors', () => {
    const total = Money.of(0.1).add(Money.of(0.2));

    expect(total.equals(Money.fromCents(30))).toBe(true);
    expect(total.toDecimalString()).toBe('0.30');
    expect(Money.zero().cents).toBe(0);
  });

  it('rejects negative and oversized amounts', () => {
    expect(() => Money.of(-0.01)).toThrow(InvalidMoneyError);
    expect(() => Money.of(NaN)).toThrow(InvalidMoneyError);
    expect(() =>
      Money.of(1_000_000).multiply(Quantity.of(1_000_000, 'un')),
    ).toThrow(InvalidMoneyError);
  });

  it('is immutable', () => {
    expect(Object.isFrozen(Money.of(5))).toBe(true);
  });
});
