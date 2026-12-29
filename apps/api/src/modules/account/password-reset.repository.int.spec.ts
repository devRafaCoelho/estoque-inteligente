import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { PasswordResetRepository } from './password-reset.repository.js';

describe('PasswordResetRepository', () => {
  let db: TestDb;
  let repo: PasswordResetRepository;
  const inMinutes = (m: number) => new Date(Date.now() + m * 60_000);

  beforeAll(async () => {
    db = await createTestDb();
    repo = new PasswordResetRepository(db.tx);
  });
  afterAll(() => db.close());

  it('lets only one of two concurrent consumers win [CA-11]', async () => {
    const { id: userId } = await db.createUser();
    await repo.create({ userId, tokenHash: 'race', expiresAt: inMinutes(5) });
    const token = await repo.findValid('race');
    const consume = () => db.tx.run(() => repo.consume(token?.id ?? ''));

    const results = await Promise.all([consume(), consume()]);

    expect(results.sort()).toEqual([false, true]);
  });

  it('ignores invalidated and expired tokens [CA-11]', async () => {
    const { id: userId } = await db.createUser();
    await repo.create({ userId, tokenHash: 'old', expiresAt: inMinutes(5) });
    await repo.create({
      userId,
      tokenHash: 'expired',
      expiresAt: inMinutes(-1),
    });

    await repo.invalidateOpen(userId);

    expect(await repo.findValid('old')).toBeNull();
    expect(await repo.findValid('expired')).toBeNull();
  });
});
