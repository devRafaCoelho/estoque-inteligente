import { AccountError } from '../src/modules/account/account.errors.js';
import type {
  OAuthProfile,
  OAuthProvider,
  SocialProvider,
} from '../src/modules/account/oauth/oauth-provider.js';

/** Estratégia falsa: o token é a chave de um perfil cadastrado no teste. */
export class FakeOAuthProvider implements OAuthProvider {
  private readonly profiles = new Map<string, OAuthProfile>();

  constructor(readonly name: SocialProvider = 'google') {}

  token(sub: string, data: Partial<OAuthProfile> = {}): string {
    this.profiles.set(sub, {
      provider: this.name,
      providerUserId: sub,
      email: `${sub}@example.com`,
      emailVerified: true,
      name: 'Ana Souza',
      avatarUrl: null,
      ...data,
    });
    return sub;
  }

  async verify(idToken: string): Promise<OAuthProfile> {
    const profile = this.profiles.get(idToken);
    if (!profile) throw new AccountError('unauthenticated', 'Token inválido');
    return profile;
  }
}
