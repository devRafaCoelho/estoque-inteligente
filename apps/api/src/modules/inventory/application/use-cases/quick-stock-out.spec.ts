import { describe, expect, it, vi } from 'vitest';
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

  it('survives failing alerts [CA-12]', async () => {
    const f = stockOutFakes();
    const id = f.product('Leite', 4);
    await f.consume.execute(f.scope, id, { quantity: 1 });
    await vi.waitFor(() =>
      expect(f.alerts.evaluated).toEqual([f.scope.userId]),
    );

    f.alerts.broken = true;
    expect((await f.markOut.execute(f.scope, id)).quantity).toBe(0);
    await vi.waitFor(() =>
      expect(f.logger.events.at(-1)).toEqual({
        event: 'alertsFailed',
        userId: f.scope.userId,
        reason: 'Error',
      }),
    );
  });
});
