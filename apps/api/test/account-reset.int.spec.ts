import { createHash } from 'node:crypto';
import {
  ForgotPasswordResponseSchema,
  ResetPasswordResponseSchema,
  SessionResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EMAIL_SENDER } from '../src/shared/email/email-sender.js';
import { resetTokenFrom } from './account-fakes.js';
import {
  startContractApp,
  uniqueEmail,
  type ContractApp,
} from './contract-client.js';
import { InMemoryEmailSender } from './in-memory-email-sender.js';

describe('password reset routes', () => {
  let app: ContractApp;
  const sender = new InMemoryEmailSender();
  const INVALID = 'Link de redefinição inválido ou expirado';
  const request = (email: string) =>
    app.ok(
      app.call('POST', '/api/auth/forgot-password', { body: { email } }),
      ForgotPasswordResponseSchema,
    );
  const reset = (token: string) =>
    app.call('POST', '/api/auth/reset-password', {
      body: { token, password: 'Nova@12345' },
    });
  const linkFor = async (email: string) => {
    await request(email);
    return resetTokenFrom(sender.sent.at(-1)?.text);
  };

  beforeAll(async () => {
    app = await startContractApp([[EMAIL_SENDER, sender]]);
  });
  afterAll(() => app.close());

  it('stores only the hash and hides unknown emails [CA-10]', async () => {
    const { user } = await app.signUp();
    const before = sender.sent.length;

    expect(await request(uniqueEmail())).toEqual({ requested: true });
    expect(sender.sent).toHaveLength(before);
    const token = await linkFor(user.email);

    const rows = await app.sql(
      'SELECT token_hash FROM password_reset_tokens WHERE user_id = $1',
      [user.id],
    );
    expect(rows).toEqual([
      { token_hash: createHash('sha256').update(token).digest('hex') },
    ]);
  });

  it('accepts a link once and rejects replaced and expired ones [CA-11]', async () => {
    const { user } = await app.signUp();
    const replaced = await linkFor(user.email);
    const token = await linkFor(user.email);

    await app.fail(reset(replaced), 400, INVALID);
    await app.ok(reset(token), ResetPasswordResponseSchema);
    await app.fail(reset(token), 400, INVALID);
    await app.ok(
      app.call('POST', '/api/auth/login', {
        body: { email: user.email, password: 'Nova@12345' },
      }),
      SessionResponseSchema,
    );

    const expired = await linkFor(user.email);
    await app.sql(
      `UPDATE password_reset_tokens SET expires_at = NOW() - interval '1 minute' WHERE user_id = $1`,
      [user.id],
    );
    await app.fail(reset(expired), 400, INVALID);
  });

  it('lets only one concurrent use through [CA-11]', async () => {
    const { user } = await app.signUp();
    const token = await linkFor(user.email);

    const responses = await Promise.all([reset(token), reset(token)]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it('answers 200 when delivery fails [CA-15]', async () => {
    const { user } = await app.signUp();
    sender.failing = true;
    try {
      await request(user.email);
    } finally {
      sender.failing = false;
    }
  });

  it('serves the migrated routes only from Nest [CA-17]', async () => {
    const { token } = await app.signUp();
    await app.expectMigrated(
      [
        ['POST', '/api/auth/forgot-password'],
        ['POST', '/api/auth/reset-password'],
      ],
      token,
    );
  });
});
