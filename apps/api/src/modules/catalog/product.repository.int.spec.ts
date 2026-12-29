import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  householdScope,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import { toPage } from '../../shared/pagination/cursor.js';
import { AliasRepository } from './alias.repository.js';
import {
  ProductRepository,
  type ProductFilters,
} from './product.repository.js';

describe('ProductRepository', () => {
  let db: TestDb;
  let products: ProductRepository;
  let aliases: AliasRepository;

  const solo = async () => householdScope((await db.createUser()).id, null);
  const add = (
    scope: HouseholdScope,
    name: string,
    data: Partial<Prisma.ProductUncheckedCreateInput> = {},
  ) =>
    db.prisma.product.create({
      data: { ...scope, name, ...data },
    });
  const names = async (scope: HouseholdScope, filters?: ProductFilters) =>
    (await products.list(scope, filters)).map((p) => p.name);

  beforeAll(async () => {
    db = await createTestDb();
    products = new ProductRepository(db.tx);
    aliases = new AliasRepository(db.tx);
  });
  afterAll(() => db.close());

  it('has a trigram index on aliases [CA-17]', async () => {
    const [index] = await db.prisma.$queryRaw<{ indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes
      WHERE indexname = 'idx_product_aliases_alias_trgm'`;

    expect(index?.indexdef).toContain('USING gin (alias gin_trgm_ops)');
  });

  it('filters by category, status and activity [CA-02]', async () => {
    const scope = await solo();
    await add(scope, 'Café', { quantity: 0, category: 'grocery' });
    await add(scope, 'Arroz', {
      quantity: 2,
      minQuantity: 2,
      category: 'grocery',
    });
    await add(scope, 'Leite', { quantity: 5, category: 'dairy' });
    await add(scope, 'Velho', { active: false });
    await add(scope, 'Excluído', { deletedAt: new Date() });

    expect(await names(scope)).toEqual(['Arroz', 'Café', 'Leite']);
    expect(await names(scope, { category: 'grocery' })).toEqual([
      'Arroz',
      'Café',
    ]);
    expect(await names(scope, { status: 'out' })).toEqual(['Café']);
    expect(await names(scope, { status: 'low' })).toEqual(['Arroz']);
    expect(await names(scope, { status: 'ok' })).toEqual(['Leite']);
    expect(await names(scope, { active: false })).toEqual(['Velho']);
  });

  it('reads the same values through raw SQL and the ORM', async () => {
    const scope = await solo();
    const { id } = await add(scope, 'Arroz', {
      quantity: 1.255,
      avgUnitPrice: 6.5,
      avgWeeklyUsage: 0.5,
      lastPurchasedAt: new Date('2026-05-01T10:20:30.123Z'),
      repurchaseDays: 30,
      consumptionCycleDays: 7,
      notes: 'x',
    });

    expect(await products.list(scope)).toEqual([
      await products.findById(scope, id),
    ]);
  });

  it('hides products from other scopes [CA-03]', async () => {
    const mine = await solo();
    const theirs = await solo();
    const { id } = await add(theirs, 'Arroz');

    expect(await names(mine)).toEqual([]);
    expect(await products.findById(mine, id)).toBeNull();
    expect(await products.findById(mine, 'nope')).toBeNull();
    expect(await products.update(mine, id, { name: 'X' })).toBeNull();
    expect(await products.softDelete(mine, id)).toBe(false);
    expect(await products.findManyByIds(mine, [id, 'nope'])).toEqual([]);
  });

  it('finds by fragment, typo and alias [CA-04]', async () => {
    const scope = await solo();
    const soap = await add(scope, 'Sabonete');
    await add(scope, 'Arroz');
    await add(scope, 'Suco 100%');
    await aliases.create(scope, soap.id, 'barra de banho');

    for (const search of ['sabo', 'sabonette', 'banho', 'sa']) {
      expect(await names(scope, { search })).toEqual(['Sabonete']);
    }
    expect(await names(scope, { search: '%' })).toEqual(['Suco 100%']);
    expect(await names(scope, { search: '_' })).toEqual([]);
    expect(await names(scope, { search: '\\' })).toEqual([]);
  });

  it('pages without gaps or repeats, even with equal names [CA-05]', async () => {
    const scope = await solo();
    await db.prisma.product.createMany({
      data: Array.from({ length: 25 }, (_, i) => ({
        ...scope,
        name: `Item ${i % 5}`,
      })),
    });
    const all = (await products.list(scope)).map((p) => p.id);

    const seen: string[] = [];
    let after: { name: string; id: string } | undefined;
    for (let i = 0; i < 3; i++) {
      const rows = await products.list(scope, { take: 11, after });
      const page = toPage(rows, 10, (r) => ({ id: r.id }));
      seen.push(...page.items.map((p) => p.id));
      after = page.items.at(-1);
      expect(page.nextCursor === null).toBe(i === 2);
    }

    expect(seen).toEqual(all);
  });

  it('runs a fixed number of queries [CA-17]', async () => {
    const count = async (size: number) => {
      const scope = await solo();
      await db.prisma.product.createMany({
        data: Array.from({ length: size }, (_, i) => ({
          ...scope,
          name: `Item ${i}`,
        })),
      });
      await products.list(scope);
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      try {
        const rows = await products.list(scope, { search: 'item' });
        expect(rows).toHaveLength(size);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };

    const few = await count(5);
    expect(few).toBeGreaterThan(0);
    expect(await count(50)).toBe(few);
  });

  it('creates, updates and soft deletes', async () => {
    const scope = await solo();
    const row = await products.create(scope, {
      name: 'Arroz',
      category: 'grocery',
      unit: 'kg',
      minQuantity: 1,
    });

    expect(row.quantity).toBe(0);
    expect(await products.idsNamed(scope, 'ARROZ')).toEqual([row.id]);
    expect(
      await products.update(scope, row.id, { minQuantity: 3 }),
    ).toMatchObject({
      minQuantity: 3,
    });
    expect(await products.softDelete(scope, row.id)).toBe(true);
    expect(await products.idsNamed(scope, 'arroz')).toEqual([]);
  });
});
