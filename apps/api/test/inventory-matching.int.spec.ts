import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CatalogDirectoryService } from '../src/modules/catalog/catalog-directory.service.js';
import { ProductRepository } from '../src/modules/catalog/product.repository.js';
import { CatalogAdapter } from '../src/modules/inventory/adapters/out/catalog/catalog-adapter.js';
import { CatalogProductMatcher } from '../src/modules/inventory/adapters/out/catalog/catalog-product-matcher.js';
import {
  inventoryScope,
  type InventoryScope,
} from '../src/modules/inventory/domain/scope.js';
import { createTestDb, type TestDb } from './test-db.js';

describe('CatalogProductMatcher', () => {
  let db: TestDb;
  let matcher: CatalogProductMatcher;
  let catalog: CatalogAdapter;

  const home = async () => {
    const { id } = await db.createUser();
    const household = await db.prisma.household.create({
      data: { name: 'Casa', ownerUserId: id },
    });
    return inventoryScope(id, household.id);
  };
  const add = async (scope: InventoryScope, name: string, alias?: string) => {
    const product = await db.prisma.product.create({
      data: { ...scope, name, unit: 'un', category: 'hygiene' },
    });
    if (alias) {
      await db.prisma.productAlia.create({
        data: { userId: scope.userId, productId: product.id, alias },
      });
    }
    return product.id;
  };
  const ids = async (scope: InventoryScope, names: string[]) =>
    (await matcher.match(scope, names)).map((p) => p?.id ?? null);

  beforeAll(async () => {
    db = await createTestDb();
    const directory = new CatalogDirectoryService(new ProductRepository(db.tx));
    matcher = new CatalogProductMatcher(directory);
    catalog = new CatalogAdapter(directory);
  });
  afterAll(() => db.close());

  it('matches aliases and typos [CA-11]', async () => {
    const scope = await home();
    const soap = await add(scope, 'Sabonete', 'barra de banho');
    const sugar = await add(scope, 'Açúcar');

    expect(
      await ids(scope, [
        'barra de banho',
        'sabonette',
        'bara de banho',
        'acucarr',
        'xyz',
        'detergente',
      ]),
    ).toEqual([soap, soap, soap, sugar, null, null]);
    expect(await catalog.hints(scope)).toEqual(['Açúcar', 'Sabonete']);
  });

  it('ignores products of another household [CA-11] [CA-13]', async () => {
    const scope = await home();
    const other = await home();
    await add(scope, 'Arroz');
    const foreign = await add(other, 'Sabonete', 'barra de banho');

    expect(
      await ids(scope, ['Sabonete', 'barra de banho', 'sabonette']),
    ).toEqual([null, null, null]);
    expect(await catalog.findMany(scope, [foreign])).toEqual([]);
  });

  it('uses a fixed number of queries [CA-17]', async () => {
    const scope = await home();
    await add(scope, 'Sabonete');
    const count = async (size: number) => {
      const names = Array.from(
        { length: size },
        (_, i) => `zz${'q'.repeat(i)}w`,
      );
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      try {
        await matcher.match(scope, names);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    expect(await count(2)).toBe(2);
    expect(await count(50)).toBe(2);
  });
});
