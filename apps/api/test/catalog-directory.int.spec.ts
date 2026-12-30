import { HouseholdResponseSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CatalogDirectoryService } from '../src/modules/catalog/catalog-directory.service.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { householdScope } from '../src/shared/household-scope/household-scope.js';
import { startContractApp, type ContractApp } from './contract-client.js';

describe('CatalogDirectoryService', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  let directory: CatalogDirectoryService;

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
    directory = app.get(CatalogDirectoryService);
  });
  afterAll(() => app.close());

  it('ranks similar products of the scope [CA-13]', async () => {
    const { user } = await app.signUp();
    const other = await app.signUp();
    const scope = householdScope(user.id, null);
    const add = (name: string, userId = user.id) =>
      prisma.product.create({ data: { userId, name } });
    const soap = await add('Sabonete');
    await add('Sabão');
    await add('Sabonete líquido');
    await add('Arroz');
    await add('Sabonette', other.user.id);

    const found = await directory.findSimilar(scope, 'sabonette', 5);

    const scores = found.map((f) => f.score);
    expect(found.map((f) => f.product.name)).toContain('Sabonete');
    expect(found.map((f) => f.product.name)).not.toContain('Sabonette');
    expect(found.map((f) => f.product.name)).not.toContain('Arroz');
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(
      (await directory.findSimilar(scope, 'sabonete', 1))[0],
    ).toMatchObject({
      product: { id: soap.id },
      score: 1,
    });
    expect(await directory.findSimilar(scope, '  ')).toEqual([]);
    expect((await directory.findById(scope, soap.id))?.name).toBe('Sabonete');
    expect(await directory.findManyByIds(scope, [soap.id])).toHaveLength(1);
    expect(await directory.findManyByIds(scope, [])).toEqual([]);
  });

  it('lists candidates and finds similar products in batch [CA-11]', async () => {
    const { user } = await app.signUp();
    const scope = householdScope(user.id, null);
    const soap = await prisma.product.create({
      data: { userId: user.id, name: 'Sabonete' },
    });
    await prisma.product.create({
      data: { userId: user.id, name: 'Inativo', active: false },
    });
    await prisma.productAlia.create({
      data: { userId: user.id, productId: soap.id, alias: 'barra de banho' },
    });

    expect(await directory.listForMatching(scope)).toMatchObject([
      { id: soap.id, name: 'Sabonete', aliases: ['barra de banho'] },
    ]);
    const found = await directory.findSimilarMany(
      scope,
      ['inativo', 'sabonette', 'sabonette', ' '],
      0.6,
    );
    expect([...found]).toEqual([['sabonette', soap.id]]);
    expect((await directory.findSimilarMany(scope, [], 0.6)).size).toBe(0);
  });

  it('moves solo products when a household is created [CA-14]', async () => {
    const { token, user } = await app.signUp();
    const product = await prisma.product.create({
      data: { userId: user.id, name: 'Arroz' },
    });
    const spy = vi.spyOn(directory, 'attachSoloData');

    const { household } = await app.ok(
      app.call('POST', '/api/households', { token, body: { name: 'Casa' } }),
      HouseholdResponseSchema,
      201,
    );

    expect(spy).toHaveBeenCalledWith(user.id, household.id);
    expect(
      await directory.findById(
        householdScope(user.id, household.id),
        product.id,
      ),
    ).not.toBeNull();
  });

  it('lists only active products of the scope', async () => {
    const { user } = await app.signUp();
    await prisma.product.createMany({
      data: [
        { userId: user.id, name: 'Ativo' },
        { userId: user.id, name: 'Inativo', active: false },
      ],
    });
    expect(
      await directory.listActive(householdScope(user.id, null)),
    ).toMatchObject([{ name: 'Ativo' }]);
  });
});
