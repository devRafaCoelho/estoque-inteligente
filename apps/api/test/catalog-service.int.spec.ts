import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CompatProductListCleanup } from '../src/legacy-bridge/compat/product-list-cleanup.js';
import { CompatProductStock } from '../src/legacy-bridge/compat/product-stock.js';
import type {
  ProductListCleanup,
  ProductStock,
} from '../src/modules/catalog/catalog.collaborators.js';
import { ProductRepository } from '../src/modules/catalog/product.repository.js';
import { ProductService } from '../src/modules/catalog/product.service.js';
import { householdScope } from '../src/shared/household-scope/household-scope.js';
import { productInput } from './catalog-fakes.js';
import { createTestDb, type TestDb } from './test-db.js';

describe('ProductService transactions', () => {
  let db: TestDb;
  const boom = () => Promise.reject(new Error('boom'));
  const build = (stock?: Partial<ProductStock>, lists?: ProductListCleanup) => {
    const real = new CompatProductStock(db.tx);
    return new ProductService(
      new ProductRepository(db.tx),
      {
        recordInitial: (...a) => real.recordInitial(...a),
        correct: (...a) => real.correct(...a),
        recentMovements: (...a) => real.recentMovements(...a),
        ...stock,
      },
      lists ?? new CompatProductListCleanup(db.tx),
      { evaluate: async () => {} },
      db.tx,
      { info: () => {}, warn: () => {} },
    );
  };
  const solo = async () => householdScope((await db.createUser()).id, null);

  beforeAll(async () => {
    db = await createTestDb();
  });
  afterAll(() => db.close());

  it('rolls back the product when the initial stock fails [CA-07]', async () => {
    const scope = await solo();

    await expect(
      build({ recordInitial: boom }).create(scope, productInput('Arroz', 2)),
    ).rejects.toThrow('boom');

    expect(
      await db.prisma.product.count({ where: { userId: scope.userId } }),
    ).toBe(0);
  });

  it('rolls back the deletion when the list cleanup fails [CA-11]', async () => {
    const scope = await solo();
    const { id } = await build().create(scope, productInput('Arroz'));

    await expect(
      build({}, { removeProduct: boom }).remove(scope, id),
    ).rejects.toThrow('boom');

    expect((await build().get(scope, id)).id).toBe(id);
  });

  it('skips the movement when the quantity rounds to zero', async () => {
    const scope = await solo();

    const product = await build().create(scope, productInput('Sal', 0.0001));

    expect(product.quantity).toBe(0);
    expect(
      await db.prisma.stockMovement.count({ where: { productId: product.id } }),
    ).toBe(0);
  });
});
