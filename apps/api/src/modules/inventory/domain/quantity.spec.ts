import { ProductCategorySchema, StockUnitSchema } from '@estoque/contracts';
import { describe, expect, it } from 'vitest';
import { InvalidQuantityError, UnitMismatchError } from './errors.js';
import { PRODUCT_CATEGORIES, Quantity, STOCK_UNITS } from './quantity.js';
import { inventoryScope } from './scope.js';

const kg = (value: number) => Quantity.of(value, 'kg');

describe('Quantity', () => {
  it('adds decimal quantities exactly [CA-01]', () => {
    const total = kg(0.1).add(kg(0.2));

    expect(total.value).toBe(0.3);
    expect(total.thousandths).toBe(300);
    expect(total.toDecimalString()).toBe('0.300');
    expect(total.subtract(kg(0.1)).equals(kg(0.2))).toBe(true);
  });

  it('rejects negative quantities [CA-01]', () => {
    expect(() => kg(-1)).toThrow(InvalidQuantityError);
    expect(() => kg(1).subtract(kg(2))).toThrow(InvalidQuantityError);
  });

  it('rejects zero for an item quantity [CA-01]', () => {
    expect(() => Quantity.positive(0, 'un')).toThrow(InvalidQuantityError);
    expect(() => Quantity.positive(0.0004, 'un')).toThrow(InvalidQuantityError);
    expect(Quantity.zero('un').isZero).toBe(true);
  });

  it('refuses to mix units [CA-01]', () => {
    const liters = Quantity.of(1, 'l');

    expect(() => kg(1).add(liters)).toThrow(UnitMismatchError);
    expect(() => kg(1).subtract(liters)).toThrow(UnitMismatchError);
    expect(() => kg(1).isGreaterThan(liters)).toThrow(UnitMismatchError);
    expect(() => kg(1).equals(liters)).toThrow(UnitMismatchError);
  });

  it('rounds extra decimals half up', () => {
    expect(kg(1.0005).thousandths).toBe(1001);
    expect(kg(0.0005).thousandths).toBe(1);
    expect(kg(1e-7).thousandths).toBe(0);
    expect(kg(123.4567).thousandths).toBe(123457);
  });

  it('rejects values that are not finite or exceed the limit', () => {
    for (const value of [NaN, Infinity, 1e9, 1e21]) {
      expect(() => kg(value)).toThrow(InvalidQuantityError);
    }
  });

  it('is immutable', () => {
    const quantity = kg(2);
    quantity.add(kg(1));

    expect(quantity.value).toBe(2);
    expect(Object.isFrozen(quantity)).toBe(true);
    expect(Object.isFrozen(inventoryScope('u1', null))).toBe(true);
  });

  it('matches the units and categories of the contracts [CA-17]', () => {
    expect([...STOCK_UNITS]).toEqual(StockUnitSchema.options);
    expect([...PRODUCT_CATEGORIES]).toEqual(ProductCategorySchema.options);
  });
});
