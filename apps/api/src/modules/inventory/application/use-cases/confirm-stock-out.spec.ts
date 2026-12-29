import { describe, expect, it, vi } from 'vitest';
import { stockOutFakes } from '../../../../../test/inventory-fakes.js';
import {
  EmptyConfirmationError,
  IdempotencyKeyReusedError,
  InsufficientStockError,
  StockOutNotDraftError,
  StockProductNotFoundError,
  UnlinkedItemError,
} from '../../domain/errors.js';
import { Quantity } from '../../domain/quantity.js';
import type { StockOutItemInput } from '../../domain/stock-out.js';
import type { ConfirmedStockOut } from './confirm-stock-out.js';

const respond = ({ stockOut, products }: ConfirmedStockOut) => ({
  status: stockOut.status,
  balances: products.map((p) => p.quantity),
});
const settle = () => new Promise((r) => setTimeout(r, 5));

async function setup(balance = 5) {
  const f = stockOutFakes();
  const productId = f.product('Leite', balance);
  const item = (n: number, extra: Partial<StockOutItemInput> = {}) => ({
    productId,
    name: 'Leite',
    quantity: Quantity.of(n, 'un'),
    ...extra,
  });
  const { id } = await f.createDraft.execute(f.scope, {
    source: 'manual',
    items: [{ productId }],
  });
  const confirm = (items: StockOutItemInput[], key?: string) =>
    f.confirmOut.execute(f.scope, id, items, {
      respond,
      claim: key
        ? {
            key,
            method: 'POST',
            path: id,
            body: items.map((i) => i.quantity.value),
          }
        : undefined,
    });
  return { ...f, productId, id, item, confirm };
}

describe('ConfirmStockOut', () => {
  it('subtracts and records [CA-04]', async () => {
    const f = await setup();
    expect(await f.confirm([f.item(1), f.item(1)])).toEqual({
      body: { status: 'confirmed', balances: [3, 3] },
      replayed: false,
    });
    expect(f.ledger.movements).toHaveLength(2);
    expect(f.ledger.audits[0]?.origin).toBe('stock_out');
    expect(f.logger.events.at(-1)).toEqual({
      event: 'stockOutConfirmed',
      stockOutId: f.id,
      userId: f.scope.userId,
      itemCount: 2,
    });
    await expect(f.confirm([f.item(1)])).rejects.toThrow(StockOutNotDraftError);
  });

  it('exceeds only with permission [CA-04]', async () => {
    const f = await setup();
    await expect(f.confirm([f.item(8)])).rejects.toThrow(
      InsufficientStockError,
    );
    await f.confirm([f.item(8, { allowZero: true })]);
    expect(f.ledger.balanceOf(f.productId)).toBe(0);
  });

  it('changes nothing on refusal [CA-05] [CA-06]', async () => {
    const f = await setup();
    await expect(f.confirm([f.item(1, { excluded: true })])).rejects.toThrow(
      EmptyConfirmationError,
    );
    await expect(f.confirm([f.item(1, { productId: null })])).rejects.toThrow(
      UnlinkedItemError,
    );
    await expect(
      f.confirm([f.item(1), f.item(1, { productId: 'missing' })]),
    ).rejects.toThrow(StockProductNotFoundError);
    expect(f.ledger.balanceOf(f.productId)).toBe(5);
    expect(f.stockOuts.rows.get(f.id)?.status).toBe('draft');
  });

  it('replays without refreshing alerts [CA-08]', async () => {
    const f = await setup();
    const first = await f.confirm([f.item(2)], 'k');
    expect(await f.confirm([f.item(2)], 'k')).toEqual({
      body: first.body,
      replayed: true,
    });
    await expect(f.confirm([f.item(3)], 'k')).rejects.toThrow(
      IdempotencyKeyReusedError,
    );
    await vi.waitFor(() => expect(f.alerts.evaluated).toHaveLength(1));
    await settle();
    expect(f.alerts.evaluated).toHaveLength(1);
  });

  it('survives failing alerts [CA-13]', async () => {
    const f = await setup();
    f.alerts.broken = true;
    await f.confirm([f.item(2)]);
    await vi.waitFor(() =>
      expect(f.logger.events.at(-1)?.event).toBe('alertsFailed'),
    );
  });
});
