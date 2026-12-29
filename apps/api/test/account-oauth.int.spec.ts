import {
  OAuthLinkResponseSchema,
  SessionResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppleOAuthProvider } from '../src/modules/account/oauth/apple-oauth.provider.js';
import { OAUTH_PROVIDERS } from '../src/modules/account/oauth/oauth-provider.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { FakeOAuthProvider } from './fake-oauth-provider.js';

describe('oauth routes', () => {
  let app: ContractApp;
  const google = new FakeOAuthProvider('google');
  const login = (idToken: string) =>
    app.call('POST', '/api/auth/google', { body: { idToken } });
  const link = (token: string, idToken: string) =>
    app.call('POST', '/api/auth/link/google', { token, body: { idToken } });

  beforeAll(async () => {
    app = await startContractApp([
      [OAUTH_PROVIDERS, [google, new AppleOAuthProvider(null)]],
    ]);
  });
  afterAll(() => app.close());

  it('signs in new and returning users, even concurrently [CA-06]', async () => {
    const token = google.token('g1');

    const sessions = await Promise.all([
      app.ok(login(token), SessionResponseSchema),
      app.ok(login(token), SessionResponseSchema),
    ]);

    expect(sessions.map((s) => s.isNewUser).sort()).toEqual([false, true]);
    expect(sessions[0].user.id).toBe(sessions[1].user.id);
  });

  it('links by email only when verified [CA-07]', async () => {
    const { user } = await app.signUp();

    await app.fail(
      login(google.token('g2', { email: user.email, emailVerified: false })),
      403,
    );
    const session = await app.ok(
      login(google.token('g3', { email: user.email })),
      SessionResponseSchema,
    );
    expect(session.user.id).toBe(user.id);
  });

  it('rejects invalid tokens and unconfigured providers [CA-08]', async () => {
    await app.fail(login('unknown'), 401);
    await app.fail(
      app.call('POST', '/api/auth/apple', { body: { idToken: 'x' } }),
      503,
      'Login com Apple não configurado no servidor',
    );
    const { token } = await app.signUp();
    await app.fail(
      app.call('POST', '/api/auth/link/apple', {
        token,
        body: { idToken: 'x' },
      }),
      503,
    );
  });

  it('links a social login to the session [CA-09]', async () => {
    const a = await app.signUp();
    const b = await app.signUp();
    const token = google.token('g4');

    expect(
      (await app.ok(link(a.token, token), OAuthLinkResponseSchema)).linked,
    ).toBe(true);
    expect(
      (await app.ok(link(a.token, token), OAuthLinkResponseSchema)).linked,
    ).toBe(false);
    await app.fail(link(b.token, token), 409);
  });

  it('serves the migrated routes only from Nest [CA-17]', async () => {
    const { token } = await app.signUp();
    await app.expectMigrated(
      ['google', 'apple', 'link/google', 'link/apple'].map(
        (p): [string, string] => ['POST', `/api/auth/${p}`],
      ),
      token,
    );
  });
});
