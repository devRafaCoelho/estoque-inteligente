import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ShoppingDataService } from '../src/modules/shopping/shopping-data.service.js';
import { ShoppingListRepository } from '../src/modules/shopping/shopping-list.repository.js';
import type { ProductListCleanup } from '../src/modules/catalog/catalog.collaborators.js';
import { ProductRepository } from '../src/modules/catalog/product.repository.js';
import { ProductService } from '../src/modules/catalog/product.service.js';
import { ProductStockAdapter } from '../src/modules/inventory/adapters/in/product-stock.adapter.js';
import { PrismaStockLedger } from '../src/modules/inventory/adapters/out/persistence/prisma-stock-ledger.js';
import { ListStockHistory } from '../src/modules/inventory/application/use-cases/list-stock-history.js';
import { householdScope } from '../src/shared/household-scope/household-scope.js';
import { Outbox } from '../src/shared/outbox/outbox.js';
import { productInput } from './catalog-fakes.js';
import { createTestDb, type TestDb } from './test-db.js';

describe('ProductService transactions', () => {
  let db: TestDb;
  const boom = () => Promise.reject(new Error('boom'));
  const build = (lists?: ProductListCleanup) =>
    new ProductService(
      new ProductRepository(db.tx),
      new ProductStockAdapter(
        new ListStockHistory(new PrismaStockLedger(db.tx)),
      ),
      lists ?? new ShoppingDataService(new ShoppingListRepository(db.tx)),
      new Outbox(db.tx),
      db.tx,
      { info: () => {}, warn: () => {} },
    );
  const solo = async () => householdScope((await db.createUser()).id, null);

  beforeAll(async () => {
    db = await createTestDb();
  });
  afterAll(() => db.close());

  it('creates a product without balance or movement [022 CA-02]', async () => {
    const scope = await solo();

    const product = await build().create(scope, productInput('Sal'));

    expect(product.quantity).toBe(0);
    const where = { productId: product.id };
    expect(await db.prisma.stockMovement.count({ where })).toBe(0);
    expect(await db.prisma.stockBalanceAudit.count({ where })).toBe(0);
  });

  it('rolls back the deletion when the list cleanup fails [CA-11]', async () => {
    const scope = await solo();
    const { id } = await build().create(scope, productInput('Arroz'));

    await expect(
      build({ removeProduct: boom }).remove(scope, id),
    ).rejects.toThrow('boom');

    expect((await build().get(scope, id)).id).toBe(id);
  });

  it('keeps the product intact when the update fails [008 CA-14]', async () => {
    const scope = await solo();
    const { id } = await build().create(scope, productInput('Arroz'));

    // Um nome maior que a coluna faz o banco recusar a edição.
    await expect(
      build().update(scope, id, { name: 'x'.repeat(201), minQuantity: 7 }),
    ).rejects.toThrow();

    expect(await build().get(scope, id)).toMatchObject({
      name: 'Arroz',
      minQuantity: 1,
    });
  });
});
