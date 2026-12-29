import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { intakeFakes } from '../../../../../test/inventory-fakes.js';
import {
  IntakeNotDraftError,
  IntakeNotFoundError,
  InvalidDraftStatusError,
  StockProductNotFoundError,
} from '../../domain/errors.js';
import { Quantity } from '../../domain/quantity.js';
import { inventoryScope } from '../../domain/scope.js';

const item = (name = 'Arroz', productId: string | null = null) => ({
  name,
  productId,
  quantity: Quantity.of(1, 'kg'),
});

describe('intake draft use cases', () => {
  let f: ReturnType<typeof intakeFakes>;
  beforeEach(() => {
    f = intakeFakes();
  });

  it('creates a manual draft and logs only counts [CA-09]', async () => {
    const rice = f.catalog.add(f.scope, 'Arroz');
    const intake = await f.create.execute(f.scope, {
      items: [item('Arroz', rice.id), item('Sal')],
    });

    expect(intake.snapshot()).toMatchObject({
      source: 'manual',
      status: 'draft',
    });
    expect(f.logger.events).toEqual([
      {
        event: 'intakeDrafted',
        source: 'manual',
        parser: 'manual',
        itemCount: 2,
        matchedCount: 1,
      },
    ]);
  });

  it('hides drafts of other people [CA-12]', async () => {
    const intake = await f.create.execute(f.scope, { items: [item()] });
    const other = inventoryScope(randomUUID(), null);

    await expect(f.get.execute(other, intake.id)).rejects.toThrow(
      IntakeNotFoundError,
    );
    await expect(
      f.update.execute(other, intake.id, { items: [item()] }),
    ).rejects.toThrow(IntakeNotFoundError);
    await expect(f.cancel.execute(other, intake.id)).rejects.toThrow(
      IntakeNotFoundError,
    );
    expect((await f.list.execute(other, { limit: 20 })).intakes).toEqual([]);
    await expect(
      f.list.execute(f.scope, { status: 'x', limit: 20 }),
    ).rejects.toThrow(InvalidDraftStatusError);
  });

  it('edits a draft keeping only its own item ids [CA-13]', async () => {
    const intake = await f.create.execute(f.scope, {
      storeName: 'Mercado',
      items: [item()],
    });
    const own = intake.items[0]?.id;
    const foreign = randomUUID();

    const edited = await f.update.execute(f.scope, intake.id, {
      items: [
        { ...item('Feijão'), id: own },
        { ...item('Sal'), id: foreign },
      ],
    });

    expect(edited.storeName).toBeNull();
    expect(edited.items[0]).toMatchObject({ id: own, name: 'Feijão' });
    expect(edited.items[1]?.id).not.toBe(foreign);
  });

  it('rejects products outside the scope [CA-13]', async () => {
    const foreign = f.catalog.add(inventoryScope(randomUUID(), null), 'Sal');
    const intake = await f.create.execute(f.scope, { items: [item()] });
    const items = [item('Sal', foreign.id)];

    await expect(f.create.execute(f.scope, { items })).rejects.toThrow(
      StockProductNotFoundError,
    );
    await expect(
      f.update.execute(f.scope, intake.id, { items }),
    ).rejects.toThrow(StockProductNotFoundError);
  });

  it('cancels one draft and clears the rest [CA-14]', async () => {
    const [first] = await Promise.all(
      [1, 2, 3].map(() => f.create.execute(f.scope, { items: [item()] })),
    );
    const id = first?.id ?? '';

    expect((await f.cancel.execute(f.scope, id)).status).toBe('cancelled');
    await expect(f.cancel.execute(f.scope, id)).rejects.toThrow(
      IntakeNotDraftError,
    );
    expect(await f.clear.execute(f.scope)).toBe(2);
  });
});
