import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ShoppingDataService } from '../src/modules/shopping/shopping-data.service.js';
import { ShoppingListRepository } from '../src/modules/shopping/shopping-list.repository.js';
import type {
  ProductListCleanup,
  ProductStock,
} from '../src/modules/catalog/catalog.collaborators.js';
import { ProductRepository } from '../src/modules/catalog/product.repository.js';
import { ProductService } from '../src/modules/catalog/product.service.js';
import { ProductStockAdapter } from '../src/modules/inventory/adapters/in/product-stock.adapter.js';
import { PrismaStockLedger } from '../src/modules/inventory/adapters/out/persistence/prisma-stock-ledger.js';
import { TransactionalUnitOfWork } from '../src/modules/inventory/adapters/out/persistence/transactional-unit-of-work.js';
import { SystemClock } from '../src/modules/inventory/adapters/out/system-clock.js';
import { ApplyStockChanges } from '../src/modules/inventory/application/use-cases/apply-stock-changes.js';
import { EstimateConsumption } from '../src/modules/inventory/application/use-cases/estimate-consumption.js';
import { ListStockHistory } from '../src/modules/inventory/application/use-cases/list-stock-history.js';
import { householdScope } from '../src/shared/household-scope/household-scope.js';
import { Outbox } from '../src/shared/outbox/outbox.js';
import { productInput } from './catalog-fakes.js';
import { createTestDb, type TestDb } from './test-db.js';

describe('ProductService transactions', () => {
  let db: TestDb;
  const boom = () => Promise.reject(new Error('boom'));
  const build = (stock?: Partial<ProductStock>, lists?: ProductListCleanup) => {
    const ledger = new PrismaStockLedger(db.tx);
    const real = new ProductStockAdapter(
      new ApplyStockChanges(
        new TransactionalUnitOfWork(db.tx),
        ledger,
        new EstimateConsumption(ledger, new SystemClock()),
      ),
      new ListStockHistory(ledger),
    );
    return new ProductService(
      new ProductRepository(db.tx),
      {
        recordInitial: (...a) => real.recordInitial(...a),
        correct: (...a) => real.correct(...a),
        recentMovements: (...a) => real.recentMovements(...a),
        ...stock,
      },
      lists ?? new ShoppingDataService(new ShoppingListRepository(db.tx)),
      new Outbox(db.tx),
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

  it('rolls back the audited correction when the update fails [008 CA-14]', async () => {
    const scope = await solo();
    const { id } = await build().create(scope, productInput('Arroz', 5));

    // Um nome maior que a coluna faz o banco recusar a edição.
    await expect(
      build().update(scope, id, { name: 'x'.repeat(201), quantity: 7 }),
    ).rejects.toThrow();

    expect((await build().get(scope, id)).quantity).toBe(5);
    expect(
      await db.prisma.stockBalanceAudit.count({ where: { productId: id } }),
    ).toBe(1);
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
