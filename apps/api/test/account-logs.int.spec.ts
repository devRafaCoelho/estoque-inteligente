import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { OAUTH_PROVIDERS } from '../src/modules/account/oauth/oauth-provider.js';
import { EMAIL_SENDER } from '../src/shared/email/email-sender.js';
import { resetTokenFrom } from './account-fakes.js';
import {
  PASSWORD,
  startContractApp,
  type ContractApp,
} from './contract-client.js';
import { FakeOAuthProvider } from './fake-oauth-provider.js';
import { InMemoryEmailSender } from './in-memory-email-sender.js';

describe('account logs', () => {
  let app: ContractApp;
  const sender = new InMemoryEmailSender();
  const google = new FakeOAuthProvider();

  beforeAll(async () => {
    app = await startContractApp([
      [EMAIL_SENDER, sender],
      [OAUTH_PROVIDERS, [google]],
    ]);
  });
  afterAll(() => app.close());

  it('records events without sensitive data [CA-19]', async () => {
    const email = 'private.person@example.com';
    const { token } = await app.signUp(email);
    const [row] = await app.sql<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE email = $1',
      [email],
    );
    const post = (path: string, body: object, auth?: string) =>
      app.call('POST', path, { body, token: auth });

    await post('/api/auth/login', { email, password: 'WrongPass#1' });
    await post('/api/auth/login', { email, password: PASSWORD });
    await post('/api/auth/google', {
      idToken: google.token('social-id-token', { email }),
    });
    await app.call('PATCH', '/api/users/me', {
      token,
      body: { cpf: '52998224725', phone: '11987654321' },
    });
    await post('/api/auth/forgot-password', { email });
    const resetToken = resetTokenFrom(sender.sent.at(-1)?.text);
    await post('/api/auth/reset-password', {
      token: resetToken,
      password: 'ResetPass#2',
    });
    await post(
      '/api/users/me/password',
      { currentPassword: 'ResetPass#2', newPassword: 'ChangedPass#3' },
      token,
    );
    sender.failing = true;
    await post('/api/auth/forgot-password', { email });

    const events = app.logs().map((log) => log.event);
    expect(events).toEqual(
      expect.arrayContaining([
        'account.registered',
        'account.login_failed',
        'account.oauth_linked',
        'account.password_reset',
        'email.failed',
      ]),
    );
    const logs = app.rawLogs.join('');
    for (const secret of [
      email,
      PASSWORD,
      'WrongPass#1',
      'ResetPass#2',
      'ChangedPass#3',
      token,
      resetToken,
      'social-id-token',
      '52998224725',
      '11987654321',
      row?.password_hash ?? 'missing',
    ]) {
      expect(logs).not.toContain(secret);
    }
  });
});
