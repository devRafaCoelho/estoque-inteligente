import {
  PasswordChangeResponseSchema,
  PreferencesResponseSchema,
  UserResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startContractApp, type ContractApp } from './contract-client.js';

describe('profile routes', () => {
  let app: ContractApp;
  const patch = (token: string, body: object) =>
    app.call('PATCH', '/api/users/me', { token, body });
  const password = (token: string, body: object) =>
    app.call('POST', '/api/users/me/password', { token, body });
  const prefs = (token: string) =>
    app.ok(
      app.call('GET', '/api/users/me/preferences', { token }),
      PreferencesResponseSchema,
    );

  beforeAll(async () => {
    app = await startContractApp();
  });
  afterAll(() => app.close());

  it('updates the profile and rejects a repeated CPF [CA-12]', async () => {
    const a = await app.signUp();
    const b = await app.signUp();

    const { user } = await app.ok(
      patch(a.token, { cpf: '123.456.789-09', lastName: '' }),
      UserResponseSchema,
    );

    expect(user).toMatchObject({ cpf: '12345678909', lastName: null });
    await app.fail(
      patch(b.token, { cpf: '12345678909' }),
      409,
      'Registro duplicado',
    );
    await app.fail(patch(b.token, {}), 422);
  });

  it('changes or creates a password [CA-14]', async () => {
    const { token, user } = await app.signUp();

    await app.fail(
      password(token, { currentPassword: 'x', newPassword: 'Nova@12345' }),
      400,
      'Senha atual incorreta',
    );
    await app.sql('UPDATE users SET password_hash = NULL WHERE id = $1', [
      user.id,
    ]);
    await app.sql('DELETE FROM user_auth_identities WHERE user_id = $1', [
      user.id,
    ]);
    await app.ok(
      password(token, { newPassword: 'Nova@12345' }),
      PasswordChangeResponseSchema,
    );

    expect(
      await app.sql(
        'SELECT provider FROM user_auth_identities WHERE user_id = $1',
        [user.id],
      ),
    ).toEqual([{ provider: 'local' }]);
  });

  it('creates default preferences synced with push subscriptions [CA-13]', async () => {
    const { token, user } = await app.signUp();
    await app.sql('DELETE FROM user_preferences WHERE user_id = $1', [user.id]);
    await app.sql(
      `INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_key) VALUES ($1, 'https://push.test/1', 'k', 'a')`,
      [user.id],
    );

    expect((await prefs(token)).preferences).toMatchObject({
      pushEnabled: true,
      quietHoursStart: '22:00',
      consumptionNudgeDays: 5,
    });

    const changes = { quietHoursStart: '21:15', notifyLowStock: false };
    const updated = await app.ok(
      app.call('PATCH', '/api/users/me/preferences', { token, body: changes }),
      PreferencesResponseSchema,
    );
    expect(updated.preferences).toMatchObject(changes);
    expect((await prefs(token)).preferences).toMatchObject(changes);
  });

  it('leaves account deletion to legacy', async () => {
    const { token } = await app.signUp();

    const res = await app.call('DELETE', '/api/users/me', { token });

    expect(app.upstreamOf(res)).toBe('legacy');
    expect(res.status).toBe(200);
  });

  it('serves the migrated routes only from Nest [CA-17]', async () => {
    const { token } = await app.signUp();
    await app.expectMigrated(
      [
        ['PATCH', '/api/users/me'],
        ['GET', '/api/users/me/preferences'],
        ['PATCH', '/api/users/me/preferences'],
        ['POST', '/api/users/me/password'],
      ],
      token,
    );
  });
});
