import { describe, expect, it } from 'vitest';
import { inventoryFakes } from '../../../../../test/inventory-fakes.js';
import { Quantity } from '../../domain/quantity.js';

describe('EstimateConsumption', () => {
  it('estimates products with a suggested quantity', async () => {
    const { scope, clock, ledger, apply, estimates } = inventoryFakes();
    const productId = ledger.add(scope, 10);
    for (let i = 0; i < 3; i++) {
      await apply.execute(
        scope,
        [{ kind: 'decrease', productId, quantity: Quantity.of(1, 'un') }],
        { origin: 'stock_out' },
      );
      clock.advanceDays(7);
    }

    const [found] = await estimates.estimate(scope);

    expect(found?.estimate).toMatchObject({ productId, stable: true });
    expect(found?.suggested?.value).toBe(1.5);
    expect(await estimates.estimate(scope, [])).toEqual([]);
  });

  it('stores nothing after a single out [CA-11]', async () => {
    const { scope, ledger, apply, estimates } = inventoryFakes();
    const productId = ledger.add(scope, 5);
    await apply.execute(
      scope,
      [{ kind: 'decrease', productId, quantity: Quantity.of(1, 'un') }],
      { origin: 'stock_out' },
    );

    expect(await estimates.refresh(scope, [productId])).toEqual([]);
    expect(await estimates.refresh(scope, [])).toEqual([]);
    expect(ledger.statsOf(productId)).toBeUndefined();
  });
});
