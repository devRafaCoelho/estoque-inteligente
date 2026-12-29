import { describe, expect, it } from 'vitest';
import {
  EmptyConfirmationError,
  InsufficientStockError,
  InvalidItemCountError,
  StockOutNotDraftError,
  StockProductNotFoundError,
  UnlinkedItemError,
} from './errors.js';
import { Quantity } from './quantity.js';
import { StockBalance } from './stock-balance.js';
import {
  defaultQuantity,
  StockOut,
  type StockOutItemInput,
} from './stock-out.js';

const now = new Date('2026-12-29T12:00:00Z');
const un = (value: number) => Quantity.of(value, 'un');
const stock = (value: number) =>
  new Map([['p1', StockBalance.of('p1', un(value))]]);
const item = (
  quantity: number,
  extra: Partial<StockOutItemInput> = {},
): StockOutItemInput => ({
  productId: 'p1',
  name: 'Leite',
  quantity: un(quantity),
  ...extra,
});
const draft = (items: StockOutItemInput[], available = 5) =>
  StockOut.draft({
    userId: 'u1',
    source: 'manual',
    items,
    balances: stock(available),
    now,
  });
const confirm = (
  stockOut: StockOut,
  available = 5,
  items?: StockOutItemInput[],
) =>
  stockOut.confirm({
    items,
    balances: stock(available),
    householdId: null,
    now,
  });

describe('StockOut', () => {
  it('limits the number of items [CA-13]', () => {
    expect(draft(Array(200).fill(item(1))).items).toHaveLength(200);
    expect(() => draft(Array(201).fill(item(1)))).toThrow(
      InvalidItemCountError,
    );
    expect(() => draft([])).toThrow(InvalidItemCountError);
  });

  it('defaults to the suggestion or one unit [CA-04]', () => {
    expect(defaultQuantity(un(2), 'un').value).toBe(2);
    expect(defaultQuantity(null, 'kg')).toEqual(Quantity.of(1, 'kg'));
  });

  it.each([
    ['confirmed', (s: StockOut) => void confirm(s)],
    ['cancelled', (s: StockOut) => s.cancel(now)],
  ])('refuses any change once %s [CA-03]', (status, close) => {
    const stockOut = draft([item(1)]);
    close(stockOut);

    expect(() => stockOut.edit([item(2)], stock(5), now)).toThrow(
      StockOutNotDraftError,
    );
    expect(() => confirm(stockOut)).toThrow(StockOutNotDraftError);
    expect(() => stockOut.cancel(now)).toThrow(StockOutNotDraftError);
    expect(stockOut.status).toBe(status);
  });

  it('rejects confirming without included items [CA-04]', () => {
    const stockOut = draft([item(1, { excluded: true })]);

    expect(() => confirm(stockOut)).toThrow(EmptyConfirmationError);
  });

  it('confirms and returns the event [CA-04]', () => {
    const stockOut = draft([item(2)]);

    const { event, changes } = confirm(stockOut);

    expect(stockOut.status).toBe('confirmed');
    expect(event).toMatchObject({
      type: 'StockOutConfirmed',
      stockOutId: stockOut.id,
      userId: 'u1',
      householdId: null,
    });
    expect(event.items[0]?.quantity.value).toBe(2);
    expect(changes[0]?.balance.quantity.value).toBe(3);
  });

  it('warns in the preview when the item exceeds the stock [CA-05]', () => {
    const balances = stock(2);
    const stockOut = StockOut.draft({
      userId: 'u1',
      source: 'natural_language',
      items: [item(5), item(1, { productId: null }), item(2)],
      balances,
      now,
    });

    expect(stockOut.items.map((i) => i.warning)).toEqual([
      'exceeds_stock',
      'product_not_found',
      null,
    ]);
    expect(stockOut.items[0]?.availableQty?.value).toBe(2);
    expect(balances.get('p1')?.quantity.value).toBe(2);

    stockOut.edit([item(1)], balances, now);
    expect(stockOut.items[0]?.warning).toBeNull();
  });

  it('empties the product only when allowed [CA-05]', () => {
    const stockOut = draft([item(5)], 2);

    expect(() => confirm(stockOut, 2)).toThrow(InsufficientStockError);
    expect(stockOut.status).toBe('draft');

    const { changes } = confirm(stockOut, 2, [item(5, { allowZero: true })]);
    expect(changes[0]?.movement?.quantity.value).toBe(2);
    expect(changes[0]?.balance.quantity.value).toBe(0);
  });

  it('requires an existing product for each confirmed item', () => {
    expect(() => confirm(draft([item(1, { productId: null })]))).toThrow(
      UnlinkedItemError,
    );
    expect(() => confirm(draft([item(1, { productId: 'p2' })]))).toThrow(
      StockProductNotFoundError,
    );
  });

  it('applies repeated items of the same product in sequence', () => {
    const stockOut = draft([item(3), item(3, { allowZero: true })]);

    const { changes } = confirm(stockOut, 5, [
      item(3),
      item(3, { allowZero: true }),
    ]);

    expect(changes.map((c) => c.balance.quantity.value)).toEqual([2, 0]);
    expect(stockOut.items[1]).toMatchObject({ warning: 'exceeds_stock' });
    expect(stockOut.items[1]?.availableQty?.value).toBe(2);
    expect(StockOut.restore(stockOut.snapshot()).status).toBe('confirmed');
  });

  it('applies the number in the product unit, like legacy', () => {
    const stockOut = draft([item(1, { quantity: Quantity.of(2, 'kg') })]);

    const { changes } = confirm(stockOut);

    expect(stockOut.items[0]?.quantity.unit).toBe('kg');
    expect(changes[0]?.balance.quantity.equals(un(3))).toBe(true);
  });
});
