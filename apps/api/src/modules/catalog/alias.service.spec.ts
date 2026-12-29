import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogFakes, productInput } from '../../../test/catalog-fakes.js';
import { AliasService } from './alias.service.js';

describe('AliasService', () => {
  let f: ReturnType<typeof catalogFakes>;
  let aliases: AliasService;
  let rice: string;
  let beans: string;

  beforeEach(async () => {
    f = catalogFakes();
    aliases = new AliasService(f.products, f.aliasRepo, f.tx);
    rice = (await f.service.create(f.scope, productInput('Arroz'))).id;
    beans = (await f.service.create(f.scope, productInput('Feijão'))).id;
  });

  it('adds a trimmed alias and frees it on removal [CA-12]', async () => {
    const added = await aliases.add(f.scope, rice, '  Agulhinha ');

    expect(added).toMatchObject({ productId: rice, alias: 'Agulhinha' });
    expect(await aliases.list(f.scope, rice)).toEqual([added]);
    expect(await aliases.remove(f.scope, rice, added.id)).toEqual({
      deleted: true,
      aliasId: added.id,
    });
    await aliases.add(f.scope, beans, 'Agulhinha');
    expect(await aliases.list(f.scope, rice)).toEqual([]);
  });

  it('rejects an alias already in use [CA-12]', async () => {
    await aliases.add(f.scope, rice, 'Agulhinha');

    for (const id of [rice, beans]) {
      await expect(aliases.add(f.scope, id, 'AGULHINHA')).rejects.toMatchObject(
        { kind: 'conflict', message: 'Este apelido já está em uso' },
      );
    }
  });

  it('rejects only the name of another product [CA-12]', async () => {
    await expect(aliases.add(f.scope, rice, 'feijão')).rejects.toMatchObject({
      kind: 'conflict',
      message: 'Já existe outro produto com esse nome',
    });
    await expect(aliases.add(f.scope, rice, 'arroz')).resolves.toMatchObject({
      alias: 'arroz',
    });
  });

  it('reuses the alias of a deleted product [CA-12]', async () => {
    await aliases.add(f.scope, rice, 'Grão');
    await f.service.remove(f.scope, rice);

    await expect(aliases.add(f.scope, beans, 'Grão')).resolves.toMatchObject({
      productId: beans,
    });
  });

  it('maps a unique violation to a conflict', async () => {
    const failing = new AliasService(
      f.products,
      {
        ...f.aliasRepo,
        create: async () => {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        },
      },
      f.tx,
    );

    await expect(failing.add(f.scope, rice, 'Grão')).rejects.toMatchObject({
      kind: 'conflict',
    });
  });

  it('reports missing products and aliases [CA-03]', async () => {
    const { id } = await aliases.add(f.scope, rice, 'Grão');
    const missing = randomUUID();

    for (const attempt of [
      () => aliases.list(f.scope, missing),
      () => aliases.add(f.scope, missing, 'Outro'),
      () => aliases.remove(f.scope, missing, id),
    ]) {
      await expect(attempt()).rejects.toMatchObject({
        message: 'Produto não encontrado',
      });
    }
    await expect(aliases.remove(f.scope, beans, id)).rejects.toMatchObject({
      message: 'Apelido não encontrado',
    });
  });
});
