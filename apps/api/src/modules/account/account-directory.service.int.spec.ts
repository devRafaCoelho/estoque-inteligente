import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { AccountDeletionHooks } from './account-deletion.hook.js';
import { AccountDirectoryService } from './account-directory.service.js';
import { AccountModule } from './account.module.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository } from './user.repository.js';

describe('AccountDirectoryService', () => {
  let db: TestDb;
  let directory: AccountDirectoryService;

  beforeAll(async () => {
    db = await createTestDb();
    directory = new AccountDirectoryService(
      new UserRepository(db.tx),
      new PreferencesRepository(db.tx),
    );
  });
  afterAll(() => db.close());

  it('returns only public data of accounts that were not deleted [CA-16]', async () => {
    const a = await db.createUser({
      email: 'a@example.com',
      passwordHash: 'hash',
    });
    const b = await db.createUser();
    const gone = await db.createUser();
    await db.prisma.user.update({
      where: { id: gone.id },
      data: { status: 'deleted' },
    });

    const found = await directory.findManyByIds([a.id, b.id, gone.id]);

    const summary = {
      id: a.id,
      email: a.email,
      firstName: 'Ana',
      lastName: null,
      avatarUrl: null,
    };
    expect(found).toHaveLength(2);
    expect(found).toContainEqual(summary);
    expect(await directory.findById(a.id)).toEqual(summary);
    expect(await directory.findByEmail('A@example.com')).toEqual(summary);
    expect(await directory.findById(gone.id)).toBeNull();
    expect(await directory.findManyByIds([])).toEqual([]);
  });

  it('is exported only alongside the deletion hooks', () => {
    expect(Reflect.getMetadata('exports', AccountModule)).toEqual([
      AccountDirectoryService,
      AccountDeletionHooks,
    ]);
  });

  it('stores the shopping view mode', async () => {
    const { id } = await db.createUser();
    expect(await directory.shoppingViewMode(id)).toBe('paper');
    await directory.setShoppingViewMode(id, 'list');
    expect(await directory.shoppingViewMode(id)).toBe('list');
  });
});
