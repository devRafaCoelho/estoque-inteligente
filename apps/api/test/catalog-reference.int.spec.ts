import {
  BrazilianStateListResponseSchema,
  CategoryListResponseSchema,
  ProductCategorySchema,
  StockUnitListResponseSchema,
  StockUnitSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startContractApp, type ContractApp } from './contract-client.js';

import { legacyFixture } from './legacy-fixtures.js';

const legacy = legacyFixture<Record<string, unknown>>('reference');

describe('reference routes', () => {
  let app: ContractApp;

  beforeAll(async () => {
    app = await startContractApp();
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
    ).toEqual(legacy.categories);
    expect(
      await app.ok(
        app.call('GET', '/api/stock-units'),
        StockUnitListResponseSchema,
      ),
    ).toEqual(legacy.units);
    expect(
      await app.ok(
        app.call('GET', '/api/brazilian-states'),
        BrazilianStateListResponseSchema,
      ),
    ).toEqual(legacy.states);
  });

  it('documents its routes [CA-16]', async () => {
    await app.expectDocumented([
      ['GET', '/api/product-categories'],
      ['GET', '/api/stock-units'],
      ['GET', '/api/brazilian-states'],
    ]);
  });
});
