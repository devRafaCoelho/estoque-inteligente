import { SessionResponseSchema, UserResponseSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PASSWORD,
  startContractApp,
  uniqueEmail,
  type ContractApp,
} from './contract-client.js';

describe('auth routes', () => {
  let app: ContractApp;
  const register = (body: object) =>
    app.call('POST', '/api/auth/register', { body });
  const login = (email: string, password = PASSWORD) =>
    app.call('POST', '/api/auth/login', { body: { email, password } });
  const me = (token?: string) => app.call('GET', '/api/auth/me', { token });

  beforeAll(async () => {
    app = await startContractApp();
  });
  afterAll(() => app.close());

  it('registers, logs in and reads the account [CA-01]', async () => {
    const email = uniqueEmail();
    const created = await app.signUp(email);

    const session = await app.ok(login(email), SessionResponseSchema);
    const { user } = await app.ok(me(session.token), UserResponseSchema);

    expect(created).toMatchObject({
      isNewUser: true,
      user: { firstName: 'Ana', lastName: 'Souza', authProviders: ['local'] },
    });
    expect(session.isNewUser).toBe(false);
    expect(user.id).toBe(created.user.id);
    expect(
      await app.sql('SELECT 1 FROM user_preferences WHERE user_id = $1', [
        user.id,
      ]),
    ).toHaveLength(1);
  });

  it('rejects duplicates and invalid input [CA-02]', async () => {
    const { user } = await app.signUp();

    await app.fail(
      register({
        name: 'Ana',
        email: user.email.toUpperCase(),
        password: PASSWORD,
      }),
      409,
      'E-mail já cadastrado',
    );
    const problem = await app.fail(
      register({ email: uniqueEmail(), password: '123' }),
      422,
      'Dados inválidos',
    );
    expect(Array.isArray(problem.details)).toBe(true);
  });

  it('answers 409 to one of two concurrent registrations [CA-02]', async () => {
    const body = { name: 'Ana', email: uniqueEmail(), password: PASSWORD };

    const responses = await Promise.all([register(body), register(body)]);

    expect(responses.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('keeps sessions and accounts compatible with legacy [CA-03]', async () => {
    const email = uniqueEmail();
    const [row] = await app.sql<{ id: string; email: string }>(
      `INSERT INTO users (first_name, email, password_hash) VALUES ('Bia', $1, $2) RETURNING id, email`,
      [email, '$2a$10$PRpcbxb8bnw1KqAo7CoYCugFSesxdpVEtRdpwdxE4GZx0J55PsZga'],
    );
    if (!row) throw new Error('missing user');

    const { token } = await app.ok(login(email), SessionResponseSchema);
    const legacy = await app.call('GET', '/api/notifications', { token });

    expect(legacy.status).toBe(200);
    expect(app.upstreamOf(legacy)).toBe('legacy');
    await app.ok(me(app.legacyToken(row)), UserResponseSchema);
  });

  it('refuses bad credentials and deleted accounts [CA-04] [CA-05]', async () => {
    const { user, token } = await app.signUp();

    await app.fail(login(user.email, 'errada'), 401, 'Credenciais inválidas');
    await app.fail(login(uniqueEmail()), 401, 'Credenciais inválidas');
    await app.fail(me(), 401);
    await app.sql('UPDATE users SET password_hash = NULL WHERE id = $1', [
      user.id,
    ]);
    expect((await app.fail(login(user.email), 401)).detail).toContain(
      'login social',
    );
    await app.sql(`UPDATE users SET status = 'deleted' WHERE id = $1`, [
      user.id,
    ]);
    await app.fail(login(user.email), 401, 'Credenciais inválidas');
    await app.fail(me(token), 404, 'Usuário não encontrado');
  });

  it('serves the migrated routes only from Nest [CA-17]', async () => {
    const { token } = await app.signUp();

    await app.expectMigrated(
      [
        ['POST', '/api/auth/register'],
        ['POST', '/api/auth/login'],
        ['GET', '/api/auth/me'],
        ['POST', '/api/auth/google'],
        ['POST', '/api/auth/apple'],
        ['POST', '/api/auth/link/google'],
        ['POST', '/api/auth/link/apple'],
        ['POST', '/api/auth/forgot-password'],
        ['POST', '/api/auth/reset-password'],
        ['PATCH', '/api/users/me'],
        ['GET', '/api/users/me/preferences'],
        ['PATCH', '/api/users/me/preferences'],
        ['POST', '/api/users/me/password'],
      ],
      token,
    );
  });
});
