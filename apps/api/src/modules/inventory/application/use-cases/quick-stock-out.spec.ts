import { describe, expect, it } from 'vitest';
import { stockOutFakes } from '../../../../../test/inventory-fakes.js';
import {
  InsufficientStockError,
  StockProductNotFoundError,
} from '../../domain/errors.js';
import { inventoryScope } from '../../domain/scope.js';

describe('quick stock-out', () => {
  it('consumes within the balance [CA-09]', async () => {
    const f = stockOutFakes();
    const id = f.product('Arroz', 5, 'kg');

    expect(await f.consume.execute(f.scope, id, { quantity: 2 })).toMatchObject(
      {
        id,
        quantity: 3,
        unit: 'kg',
      },
    );
    expect(f.ledger.movements).toMatchObject([
      { type: 'out', note: 'Baixa manual' },
    ]);
    expect(f.ledger.audits).toMatchObject([{ origin: 'quick_consume' }]);
    await expect(
      f.consume.execute(f.scope, id, { quantity: 10 }),
    ).rejects.toThrow(InsufficientStockError);
    await expect(
      f.consume.execute(inventoryScope('x', null), id, { quantity: 1 }),
    ).rejects.toThrow(StockProductNotFoundError);
    expect(f.ledger.balanceOf(id)).toBe(3);

    f.clock.advanceDays(2);
    await f.consume.execute(f.scope, id, { quantity: 1, note: 'Almoço' });
    expect(f.ledger.movements[1]?.note).toBe('Almoço');
    f.clock.advanceDays(2);
    await f.consume.execute(f.scope, id, { quantity: 1 });
    expect(f.ledger.statsOf(id)).toBeDefined();
    expect(f.logger.events[0]).toEqual({
      event: 'quickStockOut',
      kind: 'consume',
      productId: id,
      userId: f.scope.userId,
    });
  });

  it('empties a product only once [CA-10]', async () => {
    const f = stockOutFakes();
    const id = f.product('Leite', 4);

    expect((await f.markOut.execute(f.scope, id)).quantity).toBe(0);
    expect((await f.markOut.execute(f.scope, id)).quantity).toBe(0);
    expect(f.ledger.movements).toHaveLength(1);
    expect(f.ledger.movements[0]?.quantity.value).toBe(4);
    expect(f.ledger.audits).toMatchObject([{ origin: 'quick_mark_out' }]);
  });

  it('publishes an event only when the balance changes [CA-02]', async () => {
    const f = stockOutFakes();
    const id = f.product('Leite', 4);
    await f.consume.execute(f.scope, id, { quantity: 1 });
    await f.markOut.execute(f.scope, id);
    await f.markOut.execute(f.scope, id);
    expect(f.events.stockOuts).toMatchObject([
      {
        stockOutId: null,
        userId: f.scope.userId,
        items: [{ productId: id, name: 'Leite' }],
      },
      { stockOutId: null, items: [{ itemId: null }] },
    ]);
    expect(f.events.stockOuts.map((e) => e.items[0]?.quantity.value)).toEqual([
      1, 3,
    ]);
  });
});
