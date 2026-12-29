import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { accountFakes } from '../../../test/account-fakes.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { AuthService } from './auth.service.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository } from './user.repository.js';

describe('AuthService registration transaction', () => {
  let db: TestDb;
  const build = (
    identities: Pick<AuthIdentityRepository, 'create' | 'listProviders'>,
  ) => {
    const f = accountFakes();
    return new AuthService(
      new UserRepository(db.tx),
      identities,
      new PreferencesRepository(db.tx),
      f.hasher,
      db.tx,
      { issue: () => 't' },
      f.email,
      f.config,
      f.logger,
    );
  };

  beforeAll(async () => {
    db = await createTestDb();
  });
  afterAll(() => db.close());

  it('rolls back the account when the identity fails [CA-01]', async () => {
    const auth = build({
      create: () => Promise.reject(new Error('boom')),
      listProviders: async () => [],
    });

    await expect(
      auth.register({
        name: 'Ana',
        email: 'a@example.com',
        password: 'Senha@1234',
      }),
    ).rejects.toThrow('boom');
    expect(await db.prisma.user.count()).toBe(0);
    expect(await db.prisma.userPreferences.count()).toBe(0);
  });

  it('reports a concurrent duplicate as a taken email [CA-02]', async () => {
    const auth = build(new AuthIdentityRepository(db.tx));
    const input = {
      name: 'Ana',
      email: 'b@example.com',
      password: 'Senha@1234',
    };

    const results = await Promise.allSettled([
      auth.register(input),
      auth.register(input),
    ]);

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')?.reason).toMatchObject({
      message: 'E-mail já cadastrado',
    });
  });
});
