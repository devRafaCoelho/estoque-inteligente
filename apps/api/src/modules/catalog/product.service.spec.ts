import { beforeEach, describe, expect, it } from 'vitest';
import { catalogFakes, productInput } from '../../../test/catalog-fakes.js';

describe('ProductService', () => {
  let f: ReturnType<typeof catalogFakes>;
  beforeEach(() => {
    f = catalogFakes();
  });

  it('adds a cursor only when pagination is requested [CA-05]', async () => {
    for (const name of ['A', 'B', 'C'])
      await f.service.create(f.scope, productInput(name));

    expect(await f.service.list(f.scope, {})).not.toHaveProperty('nextCursor');
    const first = await f.service.list(f.scope, { limit: 2 });
    const second = await f.service.list(f.scope, {
      cursor: first.nextCursor ?? '',
    });

    expect(second.products.map((p) => p.name)).toEqual(['C']);
    expect(second.nextCursor).toBeNull();
    await expect(
      f.service.list(f.scope, { cursor: 'abc' }),
    ).rejects.toMatchObject({
      kind: 'invalid',
    });
  });

  it('rejects a duplicate name regardless of case [CA-08]', async () => {
    await f.service.create(f.scope, productInput('Arroz'));

    await expect(
      f.service.create(f.scope, productInput('arroz')),
    ).rejects.toMatchObject({
      kind: 'conflict',
    });
  });

  it('keeps going after a rejected batch item [CA-09]', async () => {
    await f.service.create(f.scope, productInput('Arroz'));
    f.failures.create = 'Quebra';

    const result = await f.service.createBatch(
      f.scope,
      ['Leite', 'arroz', 'leite', ' ', 'Quebra'].map((n) => productInput(n)),
    );

    expect(result).toMatchObject({ createdCount: 1, errorCount: 4 });
    expect(result.errors.map((e) => e.error)).toEqual([
      'Já existe um produto com esse nome',
      'Nome duplicado nesta lista',
      'Informe o nome',
      'Erro ao criar produto',
    ]);
  });

  it('fails a batch in which nothing was created [CA-09]', async () => {
    await f.service.create(f.scope, productInput('Arroz'));

    await expect(
      f.service.createBatch(f.scope, [productInput('Arroz')]),
    ).rejects.toMatchObject({
      kind: 'bad-request',
      issues: [{ field: 'products.0' }],
    });
    await f.flush();
    expect(f.alerted).toEqual([]);
  });

  it('ignores a failure while announcing a batch [CA-15]', async () => {
    f.failures.alerts = true;

    const result = await f.service.createBatch(f.scope, [productInput('Sal')]);
    await f.flush();

    expect(result.createdCount).toBe(1);
    expect(f.events).toContainEqual(
      expect.objectContaining({ event: 'catalog.event_failed' }),
    );
  });

  it('updates and removes a product [CA-10, CA-11]', async () => {
    const { id } = await f.service.create(f.scope, productInput('Sal', 3));

    expect(await f.service.update(f.scope, id, { quantity: 1 })).toMatchObject({
      quantity: 1,
      stockStatus: 'low',
    });
    expect(await f.service.remove(f.scope, id)).toEqual({
      deleted: true,
      productId: id,
    });
    expect(f.cleaned).toEqual([id]);
    await expect(f.service.get(f.scope, id)).rejects.toMatchObject({
      kind: 'not-found',
    });
  });
});
