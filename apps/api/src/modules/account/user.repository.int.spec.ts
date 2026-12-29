import { createRequire } from 'node:module';
import { UserSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { query } from '../../../test/database.js';
import { createTestDb, type TestDb } from '../../../test/test-db.js';
import { toUser } from './account.mapper.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { UserRepository } from './user.repository.js';

const { UserDto } = createRequire(import.meta.url)(
  '@estoque/legacy-api/src/dto/v1/userDto.js',
) as { UserDto(row: unknown, providers: string[]): unknown };

describe('UserRepository and AuthIdentityRepository', () => {
  let db: TestDb;
  let users: UserRepository;
  let identities: AuthIdentityRepository;

  beforeAll(async () => {
    db = await createTestDb();
    users = new UserRepository(db.tx);
    identities = new AuthIdentityRepository(db.tx);
  });
  afterAll(() => db.close());

  it('maps a stored account like the legacy DTO [CA-05]', async () => {
    const created = await users.create({
      firstName: 'Ana',
      lastName: 'Souza',
      email: 'ana@example.com',
      passwordHash: 'hash',
      defaultState: 'SP',
    });
    await identities.ensureLocal(created);
    await identities.ensureLocal(created);
    await users.touchLastLogin(created.id);
    const row = await users.update(created.id, {
      cpf: '12345678909',
      city: 'Recife',
    });

    const providers = await identities.listProviders(row.id);
    const mapped = toUser(row, providers);

    const [legacy] = await query(db.url, 'SELECT * FROM users WHERE id = $1', [
      row.id,
    ]);
    expect(providers).toEqual(['local']);
    expect(UserSchema.parse(mapped)).toEqual(
      JSON.parse(JSON.stringify(UserDto(legacy, providers))),
    );
    expect((await users.findByEmail('ana@example.com'))?.id).toBe(row.id);
  });

  it('stores and finds a social identity', async () => {
    const user = await db.createUser();
    await identities.create({
      userId: user.id,
      provider: 'google',
      providerUserId: 'g-1',
      email: user.email,
      emailVerified: true,
    });

    const identity = await identities.findByProvider('google', 'g-1');

    expect(identity?.userId).toBe(user.id);
    await identities.touchLastUsed(identity?.id ?? '');
  });

  it('updates the password under a row lock', async () => {
    const user = await db.createUser();
    await db.tx.run(async () => {
      await users.lock(user.id);
      await users.updatePassword(user.id, 'new-hash');
    });

    expect((await users.findById(user.id))?.passwordHash).toBe('new-hash');
  });
});
