import { describe, expect, it } from 'vitest';
import { inventoryFakes } from '../../../../../test/inventory-fakes.js';
import {
  InsufficientStockError,
  StockProductNotFoundError,
} from '../../domain/errors.js';
import { Quantity } from '../../domain/quantity.js';

const un = (value: number) => Quantity.of(value, 'un');

describe('ApplyStockChanges', () => {
  it('applies changes in sequence and records movements [CA-06]', async () => {
    const { scope, ledger, apply } = inventoryFakes();
    const productId = ledger.add(scope, 5);

    await apply.execute(
      scope,
      [
        { kind: 'increase', productId, quantity: un(3) },
        { kind: 'decrease', productId, quantity: un(2) },
      ],
      { origin: 'intake' },
    );

    expect(ledger.balanceOf(productId)).toBe(6);
    expect(
      ledger.movements.map((m) => [m.before.value, m.after.value]),
    ).toEqual([
      [5, 8],
      [8, 6],
    ]);
  });

  it('stores the averages from the third out [CA-11]', async () => {
    const { scope, clock, ledger, apply } = inventoryFakes();
    const productId = ledger.add(scope, 10);
    const consume = () =>
      apply.execute(scope, [{ kind: 'decrease', productId, quantity: un(1) }], {
        origin: 'stock_out',
      });

    await consume();
    clock.advanceDays(7);
    await consume();
    expect(ledger.statsOf(productId)).toBeUndefined();

    clock.advanceDays(7);
    await consume();
    expect(ledger.statsOf(productId)).toEqual({
      productId,
      avgWeeklyUsage: 1.5,
      consumptionCycleDays: 7,
    });
  });

  it('applies nothing when one operation fails', async () => {
    const { scope, ledger, apply } = inventoryFakes();
    const productId = ledger.add(scope, 5);

    await expect(
      apply.execute(
        scope,
        [
          { kind: 'decrease', productId, quantity: un(3) },
          { kind: 'decrease', productId, quantity: un(3) },
        ],
        { origin: 'stock_out' },
      ),
    ).rejects.toThrow(InsufficientStockError);
    await expect(
      apply.execute(
        scope,
        [{ kind: 'decrease', productId: 'missing', quantity: un(1) }],
        { origin: 'stock_out' },
      ),
    ).rejects.toThrow(StockProductNotFoundError);

    expect(ledger.balanceOf(productId)).toBe(5);
    expect(ledger.movements).toHaveLength(0);
  });

  it('handles mismatched units', async () => {
    const { scope, ledger, apply } = inventoryFakes();
    const productId = ledger.add(scope, 5);

    const [added, removed] = await apply.execute(
      scope,
      [
        { kind: 'increase', productId, quantity: Quantity.of(1, 'kg') },
        { kind: 'decrease', productId, quantity: un(2) },
      ],
      { origin: 'intake' },
    );

    expect(added?.movement?.quantity.unit).toBe('kg');
    expect(removed?.balance.quantity.value).toBe(4);
    expect(removed?.balance.unit).toBe('kg');
    expect(ledger.audits[0]).toMatchObject({
      actorId: scope.userId,
      origin: 'intake',
    });
  });
});
