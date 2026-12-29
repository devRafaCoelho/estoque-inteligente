import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../../../../test/test-db.js';
import {
  InvalidCursorError,
  StockOutNotDraftError,
} from '../../../domain/errors.js';
import { Quantity } from '../../../domain/quantity.js';
import { inventoryScope } from '../../../domain/scope.js';
import { StockBalance } from '../../../domain/stock-balance.js';
import { StockOut } from '../../../domain/stock-out.js';
import { PrismaStockLedger } from './prisma-stock-ledger.js';
import { PrismaStockOutRepository } from './prisma-stock-out-repository.js';

const now = new Date('2026-12-29T12:00:00Z');

describe('PrismaStockOutRepository', () => {
  let db: TestDb;
  let repo: PrismaStockOutRepository;
  const user = async () => (await db.createUser()).id;
  const must = (stockOut: StockOut | null) => {
    if (!stockOut) throw new Error('missing stock-out');
    return stockOut;
  };
  const setup = async () => {
    const userId = await user();
    const { id } = await db.prisma.product.create({
      data: { userId, name: 'Leite', quantity: 2 },
    });
    const balances = new Map([[id, StockBalance.of(id, Quantity.of(2, 'un'))]]);
    const draft = (size = 1) =>
      StockOut.draft({
        userId,
        source: 'natural_language',
        rawInput: '3 leite',
        rawPayload: { parser: 'heuristic' },
        balances,
        now,
        items: Array.from({ length: size }, () => ({
          productId: id,
          name: 'Leite',
          quantity: Quantity.of(3, 'un'),
          confidence: 0.8,
        })),
      });
    return { userId, productId: id, balances, draft };
  };

  beforeAll(async () => {
    db = await createTestDb();
    repo = new PrismaStockOutRepository(db.tx);
  });
  afterAll(() => db.close());

  it('stores a confirmation only once [CA-07]', async () => {
    const { userId, productId, balances, draft } = await setup();
    const stockOut = draft();
    await repo.create(stockOut);
    const copy = must(await repo.find(userId, stockOut.id));
    for (const s of [stockOut, copy]) {
      s.confirm({
        now,
        householdId: null,
        balances,
        items: [{ productId, name: 'Leite', quantity: Quantity.of(1, 'un') }],
      });
    }
    expect((await repo.save(stockOut)).status).toBe('confirmed');
    await expect(repo.save(copy)).rejects.toThrow(StockOutNotDraftError);
  });

  it('stores a stock-out visible only to its owner [CA-06]', async () => {
    const { userId, productId, draft } = await setup();
    const other = await user();
    const stockOut = draft(2);
    await repo.create(stockOut);

    expect(must(await repo.find(userId, stockOut.id)).snapshot()).toEqual(
      stockOut.snapshot(),
    );
    expect(await repo.find(other, stockOut.id)).toBeNull();
    expect(await db.tx.run(() => repo.lock(other, stockOut.id))).toBeNull();
    expect(await repo.find(userId, 'nope')).toBeNull();
    expect(
      (await repo.list(other, { status: 'draft', limit: 10 })).stockOuts,
    ).toEqual([]);

    const ledger = new PrismaStockLedger(db.tx);
    const mine = await ledger.read(inventoryScope(userId, null), [productId]);
    expect(mine.get(productId)?.quantity.value).toBe(2);
    expect(
      (await ledger.read(inventoryScope(other, null), [productId])).size,
    ).toBe(0);
  });

  it('saves edits and cancels drafts [CA-08]', async () => {
    const { userId, productId, balances, draft } = await setup();
    const stockOut = draft();
    await repo.create(stockOut);
    await repo.create(draft());

    const saved = await db.tx.run(async () => {
      const locked = must(await repo.lock(userId, stockOut.id));
      locked.edit(
        [{ productId, name: 'Leite', quantity: Quantity.of(1, 'un') }],
        balances,
        now,
      );
      return repo.save(locked);
    });
    expect(saved.items[0]?.warning).toBeNull();

    saved.cancel(now);
    const cancelled = await repo.save(saved);
    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.items).toHaveLength(1);
    expect(await repo.cancelDrafts(userId, now)).toBe(1);
  });

  it('pages through drafts without repetition [CA-06]', async () => {
    const id = await user();
    await db.prisma.$executeRaw`
      INSERT INTO stock_outs (user_id, source, updated_at)
      SELECT ${id}::uuid, 'manual',
             '2026-12-29 12:00:00.123456+00'::timestamptz
               + (g % 3) * interval '1 microsecond'
      FROM generate_series(1, 25) g`;

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await repo.list(id, { status: 'draft', limit: 10, cursor });
      seen.push(...page.stockOuts.map((s) => s.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    expect(new Set(seen).size).toBe(25);
    expect(seen).toHaveLength(25);
    await expect(
      repo.list(id, { status: 'draft', limit: 10, cursor: 'xx' }),
    ).rejects.toThrow(InvalidCursorError);
  });

  it('uses a fixed number of queries [CA-13]', async () => {
    const { userId, draft } = await setup();
    await repo.create(draft());
    const count = async (size: number) => {
      const stockOut = draft(size);
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      try {
        await repo.create(stockOut);
        await repo.save(stockOut);
        await repo.list(userId, { status: 'draft', limit: 10 });
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const small = await count(2);
    expect(small).toBeGreaterThan(0);
    expect(await count(50)).toBe(small);
  });
});
