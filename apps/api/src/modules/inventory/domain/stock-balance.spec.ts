import { describe, expect, it } from 'vitest';
import {
  InsufficientStockError,
  InvalidQuantityError,
  UnitMismatchError,
} from './errors.js';
import { Quantity } from './quantity.js';
import { StockBalance, type StockChange } from './stock-balance.js';

const un = (value: number) => Quantity.of(value, 'un');
const balance = (value: number) => StockBalance.of('p1', un(value));
const summary = ({ movement }: StockChange) =>
  movement && [
    movement.type,
    movement.quantity.value,
    movement.before.value,
    movement.after.value,
  ];

describe('StockBalance', () => {
  it('records a movement for each increase and decrease [CA-06]', () => {
    const added = balance(5).increase(un(3));
    const removed = added.balance.decrease(un(2));

    expect(removed.balance.quantity.value).toBe(6);
    expect(summary(added)).toEqual(['in', 3, 5, 8]);
    expect(summary(removed)).toEqual(['out', 2, 8, 6]);
  });

  it('rejects a decrease above the balance [CA-05]', () => {
    expect(() => balance(2).decrease(un(5))).toThrow(InsufficientStockError);
  });

  it('removes only what is left when emptying is allowed [CA-05]', () => {
    const change = balance(2).decrease(un(5), { allowZero: true });

    expect(change.balance.quantity.value).toBe(0);
    expect(summary(change)).toEqual(['out', 2, 2, 0]);
  });

  it('empties the balance and skips empty products', () => {
    expect(summary(balance(4).empty())).toEqual(['out', 4, 4, 0]);
    expect(balance(0).empty().movement).toBeNull();
    expect(balance(0).decrease(un(1), { allowZero: true }).movement).toBeNull();
  });

  it('corrects the balance without a movement', () => {
    const change = balance(5).correct(un(7));

    expect(change.before.value).toBe(5);
    expect(change.balance.quantity.value).toBe(7);
    expect(change.movement).toBeNull();
  });

  it('rejects empty amounts and other units', () => {
    expect(() => balance(5).increase(un(0))).toThrow(InvalidQuantityError);
    expect(() => balance(5).decrease(un(0))).toThrow(InvalidQuantityError);
    expect(() => balance(5).increase(Quantity.of(1, 'kg'))).toThrow(
      UnitMismatchError,
    );
    expect(balance(5).relabel('kg').quantity.value).toBe(5);
  });
});
