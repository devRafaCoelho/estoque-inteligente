import { createRequire } from 'node:module';
import {
  BrazilianStateListResponseSchema,
  CategoryListResponseSchema,
  ProductCategorySchema,
  StockUnitListResponseSchema,
  StockUnitSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startContractApp, type ContractApp } from './contract-client.js';

interface LegacyCatalog {
  listCategories(): Promise<unknown>;
  listUnits(): Promise<unknown>;
  listStates(): Promise<unknown>;
}

describe('reference routes', () => {
  let app: ContractApp;
  let legacy: LegacyCatalog;

  beforeAll(async () => {
    app = await startContractApp();
    legacy = createRequire(import.meta.url)(
      '@estoque/legacy-api/src/services/CatalogService.js',
    ) as LegacyCatalog;
  });
  afterAll(() => app.close());

  it('matches the contracts with the seeded catalogs', async () => {
    const { categories } = await app.ok(
      app.call('GET', '/api/product-categories'),
      CategoryListResponseSchema,
    );
    const { units } = await app.ok(
      app.call('GET', '/api/stock-units'),
      StockUnitListResponseSchema,
    );

    expect(categories.map((c) => c.code).sort()).toEqual(
      [...ProductCategorySchema.options].sort(),
    );
    expect(units.map((u) => u.code).sort()).toEqual(
      [...StockUnitSchema.options].sort(),
    );
  });

  it('serves the active items like legacy, without a token [CA-01]', async () => {
    await app.sql(
      `UPDATE product_categories SET active = FALSE WHERE code = 'frozen'`,
    );
    await app.sql(
      `UPDATE brazilian_states SET active = FALSE WHERE code = 'AC'`,
    );

    expect(
      await app.ok(
        app.call('GET', '/api/product-categories'),
        CategoryListResponseSchema,
      ),
    ).toEqual(await legacy.listCategories());
    expect(
      await app.ok(
        app.call('GET', '/api/stock-units'),
        StockUnitListResponseSchema,
      ),
    ).toEqual(await legacy.listUnits());
    expect(
      await app.ok(
        app.call('GET', '/api/brazilian-states'),
        BrazilianStateListResponseSchema,
      ),
    ).toEqual(await legacy.listStates());
  });

  it('serves the migrated routes only from Nest [CA-16]', async () => {
    await app.expectMigrated(
      [
        ['GET', '/api/product-categories'],
        ['GET', '/api/stock-units'],
        ['GET', '/api/brazilian-states'],
      ],
      '',
    );
  });
});
