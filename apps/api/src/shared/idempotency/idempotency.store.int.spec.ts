import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import {
  IdempotencyMismatchError,
  IdempotencyStore,
} from './idempotency.store.js';

describe('IdempotencyStore', () => {
  let db: TestDb;
  let store: IdempotencyStore;
  const logger = { info: vi.fn(), warn: vi.fn() };

  const request = async (key: string = randomUUID()) => ({
    userId: (await db.createUser()).id,
    key,
    method: 'POST',
    path: '/a/confirm',
    body: { n: 1 },
  });
  const expire = (userId: string) =>
    db.prisma.idempotencyKey.updateMany({
      where: { userId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

  beforeAll(async () => {
    db = await createTestDb();
    store = new IdempotencyStore(db.tx, logger);
  });
  afterAll(() => db.close());

  it('runs once for parallel calls [CA-08] [CA-09]', async () => {
    const req = await request();
    const work = vi.fn(async () => {
      expect(db.tx.inTransaction).toBe(true);
      await db.tx.client.$executeRaw`SELECT pg_sleep(0.2)`;
      return { id: randomUUID() };
    });
    const results = await Promise.all([
      store.run(req, work),
      store.run(req, work),
    ]);
    expect(work).toHaveBeenCalledTimes(1);
    expect(results[0].body).toEqual(results[1].body);
    expect(results.map((r) => r.replayed).sort()).toEqual([false, true]);
    expect(JSON.stringify(logger.info.mock.calls)).toContain(
      'idempotency.replayed',
    );
    expect(JSON.stringify(logger.info.mock.calls)).not.toContain(req.key);
  });

  it('refuses reuse with other content, per person [CA-10]', async () => {
    const req = await request('same');
    await store.run(req, async () => ({ a: 1 }));
    await expect(
      store.run({ ...req, body: { n: 2 } }, async () => ({ a: 2 })),
    ).rejects.toThrow(IdempotencyMismatchError);
    expect(logger.warn).toHaveBeenCalled();
    expect(
      await store.run(await request('same'), async () => ({ a: 3 })),
    ).toEqual({
      body: { a: 3 },
      replayed: false,
    });
    const row = await db.prisma.idempotencyKey.findFirstOrThrow({
      where: { userId: req.userId },
    });
    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBe(86_400_000);
  });

  it('forgets failures [CA-11]', async () => {
    const req = await request();
    await expect(
      store.run(req, async () => {
        throw new Error('nope');
      }),
    ).rejects.toThrow('nope');
    expect(
      (await store.run({ ...req, body: { n: 2 } }, async () => ({ ok: true })))
        .replayed,
    ).toBe(false);
  });

  it('drops expired keys and deleted accounts [CA-10] [CA-14]', async () => {
    const req = await request();
    const stale = await request();
    await store.run(req, async () => ({ a: 1 }));
    await store.run(stale, async () => ({ a: 1 }));
    await expire(req.userId);
    await expire(stale.userId);

    expect(await store.run(req, async () => ({ a: 2 }))).toEqual({
      body: { a: 2 },
      replayed: false,
    });
    const count = (userId: string) =>
      db.prisma.idempotencyKey.count({ where: { userId } });
    expect(await count(stale.userId)).toBe(0);
    await store.deleteAll(req.userId);
    expect(await count(req.userId)).toBe(0);
  });
});
