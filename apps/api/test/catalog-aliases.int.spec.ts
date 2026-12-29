import {
  ProductAliasDeleteResponseSchema,
  ProductAliasListResponseSchema,
  ProductAliasResponseSchema,
  ProductDeleteResponseSchema,
  ProductDetailResponseSchema,
  ProductListResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import {
  startContractApp,
  uniqueEmail,
  type ContractApp,
} from './contract-client.js';

interface Person {
  id: string;
  token: string;
}

describe('product alias routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;

  const person = async (): Promise<Person> => {
    const user = await prisma.user.create({
      data: { firstName: 'Ana', email: uniqueEmail() },
    });
    return { id: user.id, token: app.legacyToken(user) };
  };
  const household = async (owner: Person, ...members: Person[]) => {
    const { id } = await prisma.household.create({
      data: { name: 'Casa', ownerUserId: owner.id },
    });
    await prisma.householdMember.createMany({
      data: [owner, ...members].map((who, i) => ({
        householdId: id,
        userId: who.id,
        role: i === 0 ? 'owner' : 'member',
      })),
    });
    return id;
  };
  const call = (who: Person, method: string, path = '', body?: unknown) =>
    app.call(method, `/api/products${path}`, { token: who.token, body });
  const product = async (who: Person, name: string) =>
    (
      await app.ok(
        call(who, 'POST', '', { name }),
        ProductDetailResponseSchema,
        201,
      )
    ).product.id;
  const post = (who: Person, id: string, alias: unknown) =>
    call(who, 'POST', `/${id}/aliases`, { alias });
  const add = async (who: Person, id: string, alias: string) =>
    (await app.ok(post(who, id, alias), ProductAliasResponseSchema, 201)).alias;
  const list = async (who: Person, id: string) =>
    (
      await app.ok(
        call(who, 'GET', `/${id}/aliases`),
        ProductAliasListResponseSchema,
      )
    ).aliases;
  const remove = (who: Person, id: string, aliasId: string) =>
    call(who, 'DELETE', `/${id}/aliases/${aliasId}`);

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('adds, lists and removes aliases [CA-12]', async () => {
    const me = await person();
    const rice = await product(me, 'Arroz');
    const beans = await product(me, 'Feijão');

    const added = await add(me, rice, '  Agulhinha ');
    expect(added).toMatchObject({ productId: rice, alias: 'Agulhinha' });
    expect(await list(me, rice)).toEqual([added]);
    const found = await app.ok(
      call(me, 'GET', '?search=agulhinha'),
      ProductListResponseSchema,
    );
    expect(found.products.map((p) => p.id)).toEqual([rice]);

    await app.fail(post(me, beans, 'agulhinha'), 409);
    await app.fail(post(me, rice, 'FEIJÃO'), 409);
    await app.fail(post(me, rice, '   '), 422);
    await app.fail(remove(me, beans, added.id), 404, 'Apelido não encontrado');
    await app.fail(remove(me, rice, 'nope'), 404, 'Apelido não encontrado');

    expect(
      await app.ok(
        remove(me, rice, added.id),
        ProductAliasDeleteResponseSchema,
      ),
    ).toEqual({ deleted: true, aliasId: added.id });
    expect(await list(me, rice)).toEqual([]);
    await add(me, beans, 'Agulhinha');
  });

  it('reuses the alias of a deleted product [CA-12]', async () => {
    const me = await person();
    const old = await product(me, 'Arroz');
    await add(me, old, 'Grão');
    await app.ok(call(me, 'DELETE', `/${old}`), ProductDeleteResponseSchema);
    const next = await product(me, 'Arroz novo');

    await app.fail(call(me, 'GET', `/${old}/aliases`), 404);
    await add(me, next, 'Grão');
    expect(await prisma.productAlia.count({ where: { userId: me.id } })).toBe(
      1,
    );
  });

  it('shares uniqueness across household members [CA-12]', async () => {
    const [ana, bia] = [await person(), await person()];
    await household(ana, bia);
    const rice = await product(ana, 'Arroz');
    const beans = await product(bia, 'Feijão');

    const results = await Promise.all([
      post(ana, rice, 'Grão'),
      post(bia, beans, 'grão'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);

    const { id } = await add(ana, rice, 'Agulhinha');
    expect((await list(bia, rice)).map((a) => a.id)).toContain(id);
    await app.ok(remove(bia, rice, id), ProductAliasDeleteResponseSchema);
  });

  it('hides aliases of another household [CA-03]', async () => {
    const [owner, other] = [await person(), await person()];
    await household(owner);
    await household(other);
    const rice = await product(owner, 'Arroz');
    const { id } = await add(owner, rice, 'Agulhinha');

    await app.fail(call(other, 'GET', `/${rice}/aliases`), 404);
    await app.fail(post(other, rice, 'Outro'), 404, 'Produto não encontrado');
    await app.fail(remove(other, rice, id), 404, 'Produto não encontrado');
    await app.fail(call(other, 'GET', '/nope/aliases'), 404);
    await add(other, await product(other, 'Arroz'), 'Agulhinha');
    expect(await list(owner, rice)).toHaveLength(1);
  });

  it('answers 409 when the per-user constraint is hit', async () => {
    const me = await person();
    const left = await household(await person(), me);
    await add(me, await product(me, 'Arroz'), 'Grão');
    await prisma.householdMember.deleteMany({
      where: { householdId: left, userId: me.id },
    });

    await app.fail(
      post(me, await product(me, 'Feijão'), 'Grão'),
      409,
      'Este apelido já está em uso',
    );
  });

  it('serves the routes from Nest only [CA-16]', async () => {
    const me = await person();
    await app.expectMigrated(
      [
        ['GET', '/api/products/:id/aliases'],
        ['POST', '/api/products/:id/aliases'],
        ['DELETE', '/api/products/:id/aliases/:aliasId'],
      ],
      me.token,
    );
    await app.fail(app.call('GET', '/api/products/x/aliases'), 401);
  });
});
