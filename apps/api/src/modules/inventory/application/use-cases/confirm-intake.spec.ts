import { describe, expect, it } from 'vitest';
import { stockOutFakes } from '../../../../../test/inventory-fakes.js';
import {
  EmptyConfirmationError,
  IntakeNotDraftError,
  LinkedProductNotFoundError,
} from '../../domain/errors.js';
import type { IntakeItemInput } from '../../domain/intake.js';
import { Money } from '../../domain/money.js';
import { Quantity } from '../../domain/quantity.js';
import type { ConfirmedIntake } from './confirm-intake.js';

const item = (
  name: string,
  n: number,
  extra: Partial<IntakeItemInput> = {},
): IntakeItemInput => ({ name, quantity: Quantity.of(n, 'un'), ...extra });
const respond = ({ intake, products, purchase }: ConfirmedIntake) => ({
  status: intake.status,
  balances: products.map((p) => p.quantity),
  total: purchase?.totalAmount ?? null,
});

async function setup() {
  const f = stockOutFakes();
  const productId = f.product('Arroz', 2);
  const { id } = await f.createIn.execute(f.scope, {
    storeName: 'Mercado',
    items: [item('Arroz', 1)],
  });
  const confirm = (items: IntakeItemInput[], key?: string) =>
    f.confirmIn.execute(
      f.scope,
      id,
      { items },
      {
        respond,
        claim: key ? { key, method: 'POST', path: id, body: {} } : undefined,
      },
    );
  return { ...f, productId, id, confirm };
}

describe('ConfirmIntake', () => {
  it('adds to the balance without a purchase [CA-01] [CA-03]', async () => {
    const f = await setup();
    const { body } = await f.confirm([
      item('Arroz', 3, { productId: f.productId }),
    ]);
    expect(body).toEqual({ status: 'confirmed', balances: [5], total: null });
    expect(f.ledger.movements).toMatchObject([
      { type: 'in', note: 'Entrada manual' },
    ]);
    expect(f.events.intakes).toMatchObject([
      { intakeId: f.id, purchaseId: null, items: [{ productId: f.productId }] },
    ]);
    expect(f.catalog.details.get(f.productId)?.category).toBe('other');
    await expect(f.confirm([item('Arroz', 1)])).rejects.toThrow(
      IntakeNotDraftError,
    );
  });

  it('resolves by name and publishes the event once [CA-02] [CA-03] [CA-08]', async () => {
    const f = await setup();
    const items = [
      item('arroz', 2, { unitPrice: Money.of(4.5) }),
      item('Granola', 1),
      item('Fora', 1, { excluded: true, unitPrice: Money.of(9) }),
    ];
    const { body } = await f.confirm(items, 'k');
    expect(body).toEqual({ status: 'confirmed', balances: [4, 1], total: 9 });
    expect((await f.confirm(items, 'k')).replayed).toBe(true);
    expect(f.events.intakes).toMatchObject([
      {
        storeName: 'Mercado',
        purchaseId: expect.any(String),
        items: [
          { productId: f.productId, total: Money.of(9) },
          { name: 'Granola' },
        ],
      },
    ]);
    expect(f.logger.events.at(-1)).toMatchObject({
      event: 'intakeConfirmed',
      intakeId: f.id,
      itemCount: 2,
      purchaseId: f.events.intakes[0]?.purchaseId,
    });
  });

  it('changes nothing on refusal [CA-05] [CA-06]', async () => {
    const f = await setup();
    await expect(
      f.confirm([item('Arroz', 1, { excluded: true })]),
    ).rejects.toThrow(EmptyConfirmationError);
    await expect(
      f.confirm([item('Arroz', 1), item('X', 1, { productId: 'missing' })]),
    ).rejects.toThrow(new LinkedProductNotFoundError('X'));
    expect(f.ledger.balanceOf(f.productId)).toBe(2);
    expect(f.events.intakes).toHaveLength(0);
  });
});
