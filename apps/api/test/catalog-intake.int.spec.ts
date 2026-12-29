import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CatalogDirectoryService } from '../src/modules/catalog/catalog-directory.service.js';
import { ProductRepository } from '../src/modules/catalog/product.repository.js';
import { createTestDb, type TestDb } from './test-db.js';

const item = (name: string, productId: string | null = null) => ({
  productId,
  name,
  unit: 'kg' as const,
  category: 'grocery' as const,
  unitPrice: 5,
});

describe('catalog intake preparation', () => {
  let db: TestDb;
  let catalog: CatalogDirectoryService;
  const scope = async () => ({
    userId: (await db.createUser()).id,
    householdId: null,
  });

  beforeAll(async () => {
    db = await createTestDb();
    catalog = new CatalogDirectoryService(new ProductRepository(db.tx));
  });
  afterAll(() => db.close());

  it('creates one product for parallel intakes [CA-02]', async () => {
    const me = await scope();
    const [a, b] = await Promise.all([
      db.tx.run(() =>
        catalog.prepareIntake(me, [item('Granola'), item('GRANOLA')]),
      ),
      db.tx.run(() => catalog.prepareIntake(me, [item('granola')])),
    ]);
    expect(new Set([...a, ...b]).size).toBe(1);
    const rows = await db.prisma.product.findMany({
      where: { userId: me.userId },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ unit: 'kg', category: 'grocery' });
    expect(rows[0]?.quantity.toNumber()).toBe(0);
    expect(rows[0]?.minQuantity.toNumber()).toBe(1);
  });

  it('reports unknown links without creating [CA-06]', async () => {
    const me = await scope();
    const other = await scope();
    const [foreign] = await db.tx.run(() =>
      catalog.prepareIntake(other, [item('Arroz')]),
    );
    expect(
      await db.tx.run(() =>
        catalog.prepareIntake(me, [
          item('Novo'),
          item('X', foreign),
          item('Y', randomUUID()),
        ]),
      ),
    ).toEqual([null, null, null]);
    expect(
      await db.prisma.product.count({ where: { userId: me.userId } }),
    ).toBe(0);
  });

  it('updates details and keeps absent prices [CA-01]', async () => {
    const me = await scope();
    const [id] = await db.tx.run(() =>
      catalog.prepareIntake(me, [item('Arroz')]),
    );
    if (!id) throw new Error('missing');
    await db.tx.run(() =>
      catalog.applyIntakeDetails(me, [
        { productId: id, unit: 'un', category: 'beverages', unitPrice: 7.5 },
        { productId: id, unit: 'g', category: 'other', unitPrice: null },
      ]),
    );
    expect(await catalog.findById(me, id)).toMatchObject({
      unit: 'g',
      category: 'other',
      avgUnitPrice: 7.5,
    });
  });
});
