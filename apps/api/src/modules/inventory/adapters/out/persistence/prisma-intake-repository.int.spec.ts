import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../../../../test/test-db.js';
import {
  IntakeNotDraftError,
  InvalidCursorError,
} from '../../../domain/errors.js';
import { Intake } from '../../../domain/intake.js';
import { Money } from '../../../domain/money.js';
import { Quantity } from '../../../domain/quantity.js';
import { PrismaIntakeRepository } from './prisma-intake-repository.js';

const now = new Date('2026-12-29T12:00:00Z');
const draft = (userId: string, size = 1) =>
  Intake.draft({
    userId,
    source: 'manual',
    storeName: 'Mercado',
    now,
    rawPayload: { parser: 'manual', modelItems: [{ name: 'Arroz' }] },
    items: Array.from({ length: size }, (_, i) => ({
      name: `Item ${i}`,
      quantity: Quantity.of(1.255, 'kg'),
      unitPrice: Money.of(10.1),
      confidence: 0.9,
    })),
  });

describe('PrismaIntakeRepository', () => {
  let db: TestDb;
  let repo: PrismaIntakeRepository;
  const user = async () => (await db.createUser()).id;
  const must = (intake: Intake | null) => {
    if (!intake) throw new Error('missing intake');
    return intake;
  };

  beforeAll(async () => {
    db = await createTestDb();
    repo = new PrismaIntakeRepository(db.tx);
  });
  afterAll(() => db.close());

  it('stores a confirmation only once [CA-07]', async () => {
    const id = await user();
    const intake = draft(id);
    await repo.create(intake);
    const copy = must(await repo.find(id, intake.id));
    intake.confirm({ now, householdId: null });
    copy.confirm({ now, householdId: null });
    expect((await repo.save(intake)).status).toBe('confirmed');
    await expect(repo.save(copy)).rejects.toThrow(IntakeNotDraftError);
  });

  it('stores and restores an intake [CA-09]', async () => {
    const id = await user();
    const intake = draft(id, 3);
    await repo.create(intake);

    const found = must(await repo.find(id, intake.id)).snapshot();
    const { rawPayload, ...rest } = intake.snapshot();
    expect(found).toEqual({
      ...rest,
      rawPayload: { ...rawPayload, storeName: 'Mercado' },
    });
    expect(await repo.find(await user(), intake.id)).toBeNull();
    expect(await repo.find(id, 'nope')).toBeNull();
  });

  it('pages through drafts without repetition [CA-12]', async () => {
    const id = await user();
    await db.prisma.$executeRaw`
      INSERT INTO stock_intakes (user_id, source, updated_at)
      SELECT ${id}::uuid, 'manual',
             '2026-12-29 12:00:00.123456+00'::timestamptz
               + (g % 3) * interval '1 microsecond'
      FROM generate_series(1, 25) g`;

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await repo.list(id, { status: 'draft', limit: 10, cursor });
      seen.push(...page.intakes.map((i) => i.id));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);

    expect(seen).toHaveLength(25);
    expect(new Set(seen).size).toBe(25);
    await expect(
      repo.list(id, { status: 'draft', limit: 10, cursor: 'xx' }),
    ).rejects.toThrow(InvalidCursorError);
  });

  it('serializes a concurrent cancel and edit [CA-13]', async () => {
    const id = await user();
    const intake = draft(id);
    await repo.create(intake);

    const cancel = db.tx.run(async () => {
      const locked = must(await repo.lock(id, intake.id));
      await sleep(200);
      locked.cancel(now);
      await repo.save(locked);
    });
    await sleep(50);
    const edit = db.tx.run(async () => {
      must(await repo.lock(id, intake.id)).edit({ items: intake.items }, now);
    });

    await cancel;
    await expect(edit).rejects.toThrow(IntakeNotDraftError);
  });

  it('keeps legacy payload keys when editing [CA-13]', async () => {
    const id = await user();
    const row = await db.prisma.stockIntake.create({
      data: {
        userId: id,
        source: 'natural_language',
        rawPayload: { parser: 'heuristic', via: 'intake_parse_text' },
        stockIntakeItems: { create: { name: 'Leite', quantity: 1 } },
      },
    });

    const saved = await db.tx.run(async () => {
      const intake = must(await repo.lock(id, row.id));
      expect(intake.items[0]?.category).toBeNull();
      intake.edit({ storeName: 'Feira', items: intake.items }, now);
      return repo.save(intake);
    });

    expect(saved.snapshot().rawPayload).toEqual({
      parser: 'heuristic',
      via: 'intake_parse_text',
      storeName: 'Feira',
    });
    expect(saved.items).toHaveLength(1);
  });

  it('cancels only the drafts of the user [CA-14]', async () => {
    const id = await user();
    const other = await user();
    const foreign = draft(other);
    for (const intake of [draft(id), draft(id), foreign]) {
      await repo.create(intake);
    }
    expect(await repo.cancelDrafts(id, now)).toBe(2);
    expect(must(await repo.find(other, foreign.id)).status).toBe('draft');
  });

  it('uses a fixed number of queries [CA-17]', async () => {
    const count = async (size: number) => {
      const id = await user();
      await repo.create(draft(id));
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      try {
        await repo.create(draft(id, size));
        const page = await repo.list(id, { status: 'draft', limit: 20 });
        expect(page.intakes.map((i) => i.itemCount)).toContain(size);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const few = await count(2);
    expect(few).toBeGreaterThan(0);
    expect(await count(50)).toBe(few);
  });
});
