import { createRequire } from 'node:module';
import {
  HouseholdResponseSchema,
  ProductBatchResponseSchema,
  ProductDeleteResponseSchema,
  ProductDetailResponseSchema,
  ProductListResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Prisma } from '../src/generated/prisma/client.js';
import { PRODUCT_STOCK } from '../src/modules/catalog/catalog.collaborators.js';
import { ProductStockAdapter } from '../src/modules/inventory/adapters/in/product-stock.adapter.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import {
  startContractApp,
  uniqueEmail,
  type ContractApp,
} from './contract-client.js';

interface LegacyProducts {
  list(userId: string, filters: object): Promise<unknown>;
  get(userId: string, id: string): Promise<unknown>;
}
interface Person {
  id: string;
  token: string;
}

const plain = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('product routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  let legacy: LegacyProducts;

  const person = async (): Promise<Person> => {
    const user = await prisma.user.create({
      data: { firstName: 'Ana', email: uniqueEmail() },
    });
    return { id: user.id, token: app.legacyToken(user) };
  };
  const call = (who: Person, method: string, path = '', body?: unknown) =>
    app.call(method, `/api/products${path}`, { token: who.token, body });
  const create = async (who: Person, body: object) =>
    (
      await app.ok(
        call(who, 'POST', '', body),
        ProductDetailResponseSchema,
        201,
      )
    ).product;
  const list = (who: Person, query = '') =>
    app.ok(call(who, 'GET', query), ProductListResponseSchema);
  const detail = async (who: Person, id: string) =>
    (await app.ok(call(who, 'GET', `/${id}`), ProductDetailResponseSchema))
      .product;
  const batch = (who: Person, products: object[]) =>
    call(who, 'POST', '/batch', { products });

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
    const load = createRequire(import.meta.url);
    const products = load(
      '@estoque/legacy-api/src/repositories/ProductRepository.js',
    ) as {
      list(userId: string, filters: object): Promise<object[]>;
      findById(userId: string, id: string): Promise<object>;
    };
    const movements = load(
      '@estoque/legacy-api/src/repositories/StockMovementRepository.js',
    ) as { listByProduct(userId: string, id: string): Promise<object[]> };
    const dto = load('@estoque/legacy-api/src/dto/v1/productDto.js') as {
      ProductListDto(row: object): unknown;
      ProductDetailDto(row: object, movements: object[]): unknown;
    };
    // Mesma montagem que o serviço legado removido fazia.
    legacy = {
      list: async (userId, filters) =>
        (await products.list(userId, filters)).map((r) =>
          dto.ProductListDto(r),
        ),
      get: async (userId, id) =>
        dto.ProductDetailDto(
          await products.findById(userId, id),
          await movements.listByProduct(userId, id),
        ),
    };
  });
  afterAll(() => app.close());

  it('lists the same products as legacy [CA-02]', async () => {
    const me = await person();
    const items: Omit<Prisma.ProductCreateManyInput, 'userId'>[] = [
      { name: 'banana', quantity: 0, category: 'produce' },
      {
        name: 'Arroz',
        quantity: 1.5,
        minQuantity: 2,
        category: 'grocery',
        avgUnitPrice: 6.5,
      },
      { name: 'Água', quantity: 9, category: 'beverages', repurchaseDays: 7 },
      { name: 'Leite', quantity: 3, minQuantity: 0, active: false },
      { name: 'Sumiu', deletedAt: new Date() },
    ];
    await prisma.product.createMany({
      data: items.map((p) => ({ ...p, userId: me.id })),
    });

    const cases: [string, object][] = [
      ['', {}],
      ['?status=out', { status: 'out' }],
      ['?status=low', { status: 'low' }],
      ['?status=ok', { status: 'ok' }],
      ['?category=grocery', { category: 'grocery' }],
      ['?active=false', { active: false }],
      ['?active=true&page=2&pageSize=1', { active: true }],
    ];
    for (const [query, filters] of cases) {
      expect(await list(me, query)).toEqual({
        products: plain(await legacy.list(me.id, filters)),
      });
    }
    expect((await list(me)).products).toHaveLength(3);
  });

  it('hides products of another household [CA-03]', async () => {
    const owner = await person();
    await app.ok(
      app.call('POST', '/api/households', {
        token: owner.token,
        body: { name: 'Casa' },
      }),
      HouseholdResponseSchema,
      201,
    );
    const { id } = await create(owner, { name: 'Arroz' });
    const other = await person();

    expect((await list(other)).products).toEqual([]);
    await app.fail(call(other, 'GET', `/${id}`), 404, 'Produto não encontrado');
    await app.fail(call(other, 'PATCH', `/${id}`, { name: 'X' }), 404);
    await app.fail(call(other, 'DELETE', `/${id}`), 404);
    await app.fail(call(other, 'GET', '/nope'), 404);
    await create(other, { name: 'Arroz' });
  });

  it('walks through all pages [CA-05]', async () => {
    const me = await person();
    await prisma.product.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({
        userId: me.id,
        name: `Produto ${String(i).padStart(2, '0')}`,
      })),
    });

    const pages: string[][] = [];
    let cursor: string | null | undefined;
    do {
      const page = await list(
        me,
        `?limit=10${cursor ? `&cursor=${cursor}` : ''}`,
      );
      pages.push(page.products.map((p) => p.name));
      cursor = page.nextCursor;
    } while (cursor);

    expect(pages.map((p) => p.length)).toEqual([10, 10, 5]);
    expect(new Set(pages.flat()).size).toBe(25);
    expect(cursor).toBeNull();
    await app.fail(call(me, 'GET', '?limit=101'), 422);
    await app.fail(call(me, 'GET', '?cursor=invalid'), 422, 'Cursor inválido');
  });

  it('creates a product with its initial movement [CA-06, CA-07]', async () => {
    const me = await person();

    const product = await create(me, {
      name: 'Arroz',
      quantity: 5,
      unit: 'kg',
      category: 'grocery',
      avgUnitPrice: 6.5,
      repurchaseDays: 30,
      notes: '',
    });

    expect(product).toMatchObject({
      quantity: 5,
      stockStatus: 'ok',
      movements: [],
    });
    expect(product.lastPurchasedAt).not.toBeNull();
    const loaded = await detail(me, product.id);
    expect(loaded.movements).toMatchObject([
      {
        type: 'in',
        quantity: 5,
        quantityBefore: 0,
        quantityAfter: 5,
        note: 'Cadastro inicial',
      },
    ]);
    expect(loaded).toEqual(plain(await legacy.get(me.id, product.id)));
    await app.fail(
      call(me, 'POST', '', { name: 'X', category: 'grains' }),
      422,
    );

    await prisma.stockMovement.createMany({
      data: Array.from({ length: 55 }, (_, i) => ({
        userId: me.id,
        productId: product.id,
        type: 'out' as const,
        quantity: 1,
        unit: 'kg' as const,
        quantityBefore: 5,
        quantityAfter: 4,
        createdAt: new Date(Date.now() + (i + 1) * 1000),
      })),
    });
    const { movements } = await detail(me, product.id);
    expect(movements).toHaveLength(50);
    const dates = movements.map((m) => m.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it('creates one product on concurrent requests [CA-08]', async () => {
    const me = await person();

    const results = await Promise.all([
      call(me, 'POST', '', { name: 'Arroz' }),
      call(me, 'POST', '', { name: 'arroz' }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('creates batches partially and refreshes alerts [CA-09, CA-15]', async () => {
    const me = await person();
    await create(me, { name: 'Arroz', quantity: 5 });

    const result = await app.ok(
      batch(me, [{ name: 'Café', quantity: 0 }, { name: 'arroz' }]),
      ProductBatchResponseSchema,
      201,
    );

    expect(result).toMatchObject({
      createdCount: 1,
      errorCount: 1,
      errors: [{ index: 1, name: 'arroz' }],
    });
    await vi.waitFor(
      async () =>
        expect(
          await prisma.notification.count({
            where: { userId: me.id, productId: result.created[0]?.id },
          }),
        ).toBe(1),
      { timeout: 5000 },
    );
    const problem = await app.fail(
      batch(me, [{ name: 'Arroz' }]),
      400,
      'Já existe um produto com esse nome',
    );
    expect(problem.errors).toEqual([
      { field: 'products.0', message: 'Já existe um produto com esse nome' },
    ]);
  });

  it('updates a product [CA-10]', async () => {
    const me = await person();
    const { id } = await create(me, { name: 'Arroz', quantity: 5 });

    const { product } = await app.ok(
      call(me, 'PATCH', `/${id}`, {
        minQuantity: 6,
        quantity: 5,
        notes: 'Atacado',
      }),
      ProductDetailResponseSchema,
    );

    expect(product).toMatchObject({
      minQuantity: 6,
      stockStatus: 'low',
      notes: 'Atacado',
    });
    expect(product.movements).toHaveLength(1);
    expect(
      (
        await app.ok(
          call(me, 'PATCH', `/${id}`, { quantity: 2.5 }),
          ProductDetailResponseSchema,
        )
      ).product.quantity,
    ).toBe(2.5);
    await app.fail(call(me, 'PATCH', `/${id}`, {}), 422);
  });

  it('audits initial stock and corrections through inventory [008 CA-14]', async () => {
    const me = await person();
    const { id } = await create(me, { name: 'Arroz', quantity: 5 });

    const { product } = await app.ok(
      call(me, 'PATCH', `/${id}`, { quantity: 7 }),
      ProductDetailResponseSchema,
    );

    expect(app.get(PRODUCT_STOCK)).toBeInstanceOf(ProductStockAdapter);
    expect(product.quantity).toBe(7);
    expect(product.movements).toHaveLength(1);
    expect(
      await app.sql(
        `SELECT quantity_before::float8 AS before, quantity_after::float8 AS after,
           actor_id::text AS actor, origin
         FROM stock_balance_audits WHERE product_id = $1 ORDER BY changed_at`,
        [id],
      ),
    ).toEqual([
      { before: 0, after: 5, actor: me.id, origin: 'initial' },
      { before: 5, after: 7, actor: me.id, origin: 'correction' },
    ]);
  });

  it('shows movements from every household member [008 CA-15]', async () => {
    const owner = await person();
    const member = await person();
    const { household } = await app.ok(
      app.call('POST', '/api/households', {
        token: owner.token,
        body: { name: 'Casa' },
      }),
      HouseholdResponseSchema,
      201,
    );
    await prisma.householdMember.create({
      data: { householdId: household.id, userId: member.id, role: 'member' },
    });
    const { id } = await create(owner, { name: 'Arroz', quantity: 5 });
    await prisma.stockMovement.create({
      data: {
        userId: member.id,
        productId: id,
        type: 'out',
        quantity: 2,
        unit: 'un',
        quantityBefore: 5,
        quantityAfter: 3,
        note: 'Do outro membro',
        createdAt: new Date(Date.now() + 1000),
      },
    });

    for (const who of [owner, member]) {
      expect((await detail(who, id)).movements.map((m) => m.note)).toEqual([
        'Do outro membro',
        'Cadastro inicial',
      ]);
    }
  });

  it('removes a product and keeps its history [CA-11]', async () => {
    const me = await person();
    const { id } = await create(me, { name: 'Arroz', quantity: 5 });
    const shopping = await prisma.shoppingList.create({
      data: { userId: me.id },
    });
    await prisma.shoppingListItem.create({
      data: { shoppingListId: shopping.id, productId: id, name: 'Arroz' },
    });

    expect(
      await app.ok(call(me, 'DELETE', `/${id}`), ProductDeleteResponseSchema),
    ).toEqual({
      deleted: true,
      productId: id,
    });

    expect((await list(me)).products).toEqual([]);
    expect(
      await prisma.shoppingListItem.count({ where: { productId: id } }),
    ).toBe(0);
    expect(await prisma.stockMovement.count({ where: { productId: id } })).toBe(
      1,
    );
    await app.fail(call(me, 'DELETE', `/${id}`), 404);
  });

  it('serves every product route from Nest [CA-16]', async () => {
    const me = await person();
    const { id } = await create(me, { name: 'Arroz', quantity: 5 });

    for (const res of [
      await call(me, 'POST', `/${id}/consume`, { quantity: 2 }),
      await call(me, 'POST', `/${id}/mark-out`, {}),
    ]) {
      expect(res.status).toBe(200);
      expect(app.upstreamOf(res)).toBe('nest');
    }
    expect((await detail(me, id)).quantity).toBe(0);

    await app.fail(app.call('GET', '/api/products'), 401);
    await app.expectMigrated(
      [
        ['GET', '/api/products'],
        ['POST', '/api/products'],
        ['POST', '/api/products/batch'],
        ['GET', '/api/products/:id'],
        ['PATCH', '/api/products/:id'],
        ['DELETE', '/api/products/:id'],
      ],
      me.token,
    );
  });

  it('logs events without the searched text', async () => {
    const me = await person();
    await list(me, '?search=segredinho');

    expect(app.logs().map((log) => log.event)).toEqual(
      expect.arrayContaining([
        'catalog.product_created',
        'catalog.batch_created',
        'catalog.product_deleted',
      ]),
    );
    expect(app.rawLogs.join('')).not.toContain('segredinho');
  });
});
