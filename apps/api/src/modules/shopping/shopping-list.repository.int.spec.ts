import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { countQueries } from '../../../test/count-queries.js';
import { newItem } from '../../../test/shopping-fixtures.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import {
  householdScope,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import { planAddition } from './list-items.js';
import { ShoppingDataService } from './shopping-data.service.js';
import { ShoppingListRepository } from './shopping-list.repository.js';

describe('ShoppingListRepository', () => {
  let db: TestDb;
  let lists: ShoppingListRepository;
  const solo = async () => householdScope((await db.createUser()).id, null);
  const add = (scope: HouseholdScope) =>
    db.tx.run(async () => {
      const list = await lists.lockOrCreate(scope);
      const plan = planAddition(await lists.items(list.id), [newItem()]);
      await lists.updateItems(list.id, plan.update);
      await lists.createItems(list.id, plan.create);
      return list.id;
    });

  beforeAll(async () => {
    db = await createTestDb();
    lists = new ShoppingListRepository(db.tx);
  });
  afterAll(() => db.close());

  it('creates a single list under concurrency [CA-01]', async () => {
    const scope = await solo();
    const found = await Promise.all(
      [1, 2, 3].map(() => lists.ensureActive(scope)),
    );
    expect(new Set(found.map((l) => l.id)).size).toBe(1);
    expect(await lists.findActive(await solo())).toBeNull();
  });

  it('serializes concurrent additions [CA-13]', async () => {
    const scope = await solo();
    const [id] = await Promise.all([add(scope), add(scope), add(scope)]);
    expect(await lists.items(id ?? '')).toMatchObject([{ suggestedQty: 6 }]);
  });

  it('writes in batches [CA-13]', async () => {
    const { id } = await lists.ensureActive(await solo());
    const write = (n: number) => async () => {
      const created = await lists.createItems(
        id,
        Array.from({ length: n }, (_, i) => newItem({ name: `I${i}` })),
      );
      await lists.updateItems(
        id,
        created.map((i) => ({ ...i, suggestedQty: null, priority: 'high' })),
      );
      await lists.removeItems(
        id,
        created.map((i) => i.id),
      );
    };
    expect(await countQueries(write(20))).toBe(await countQueries(write(2)));
    expect(await lists.findItem(id, 'nope')).toBeNull();
  });

  it('serves catalog and household [CA-12]', async () => {
    const scope = await solo();
    const data = new ShoppingDataService(lists);
    const list = await lists.ensureActive(scope);
    const product = await db.prisma.product.create({
      data: { userId: scope.userId, name: 'Arroz' },
    });
    await lists.createItems(list.id, [newItem({ productId: product.id })]);
    await data.removeProduct(product.id);
    expect(await lists.items(list.id)).toEqual([]);

    const home = await db.prisma.household.create({
      data: { name: 'Casa', ownerUserId: scope.userId },
    });
    await data.attachSoloData(scope.userId, home.id);
    expect(
      (await lists.findActive(householdScope(scope.userId, home.id)))?.id,
    ).toBe(list.id);
  });
});
