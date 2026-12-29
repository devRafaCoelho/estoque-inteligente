import { beforeEach, describe, expect, it } from 'vitest';
import { accountFakes } from '../../../test/account-fakes.js';
import { FakeOAuthProvider } from '../../../test/fake-oauth-provider.js';
import { OAuthService } from './oauth.service.js';

describe('OAuthService', () => {
  let f: ReturnType<typeof accountFakes>;
  let fake: FakeOAuthProvider;
  let service: OAuthService;
  const login = (idToken: string) => service.login('google', { idToken });

  beforeEach(() => {
    f = accountFakes();
    fake = new FakeOAuthProvider();
    service = new OAuthService(
      [fake],
      f.userRepo,
      f.identityRepo,
      f.preferencesRepo,
      f.auth,
      f.tx,
      f.email,
      f.config,
      f.logger,
    );
  });

  it('creates the account once [CA-06]', async () => {
    const token = fake.token('g1');

    const first = await login(token);
    const second = await login(token);

    expect(first).toMatchObject({
      isNewUser: true,
      user: { name: 'Ana Souza', authProviders: ['google'] },
    });
    expect(second).toMatchObject({
      isNewUser: false,
      user: { id: first.user.id },
    });
    expect(f.sender.sent).toHaveLength(1);
  });

  it('creates a placeholder email when the provider sends none', async () => {
    const session = await login(fake.token('g2', { email: null, name: null }));

    expect(session.user).toMatchObject({
      email: 'google_g2@users.estoque-inteligente.local',
      firstName: 'google_g2',
    });
  });

  it('links to an existing account with a verified email [CA-07]', async () => {
    const user = await f.addUser();

    const session = await login(
      fake.token('g1', { email: user.email, avatarUrl: 'https://img.test/a' }),
    );

    expect(session).toMatchObject({
      isNewUser: false,
      user: {
        id: user.id,
        avatarUrl: 'https://img.test/a',
        authProviders: ['google', 'local'],
      },
    });
  });

  it('refuses to link an unverified email [CA-07]', async () => {
    const user = await f.addUser();

    await expect(
      login(fake.token('g1', { email: user.email, emailVerified: false })),
    ).rejects.toMatchObject({ kind: 'forbidden' });
    expect(f.identities).toHaveLength(0);
  });

  it('refuses deleted accounts', async () => {
    const token = fake.token('g1');
    f.markDeleted((await login(token)).user.id);

    await expect(login(token)).rejects.toThrow('indisponível');
    await expect(
      login(fake.token('g2', { email: 'g1@example.com' })),
    ).rejects.toThrow('encerrada');
  });

  it('links manually and rejects identities of other accounts [CA-09]', async () => {
    const a = await f.addUser();
    const b = await f.addUser({ email: 'b@example.com' });
    const request = { idToken: fake.token('g1') };

    expect((await service.link(a.id, 'google', request)).linked).toBe(true);
    expect((await service.link(a.id, 'google', request)).linked).toBe(false);
    await expect(service.link(b.id, 'google', request)).rejects.toMatchObject({
      kind: 'conflict',
    });
  });
});
