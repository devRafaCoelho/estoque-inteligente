import {
  claim,
  flag,
  remoteKeys,
  verifyIdToken,
  type KeySet,
  type OAuthHints,
  type OAuthProfile,
  type OAuthProvider,
} from './oauth-provider.js';

export class AppleOAuthProvider implements OAuthProvider {
  readonly name = 'apple';

  constructor(
    private readonly clientId: string | null,
    private readonly keys: KeySet = remoteKeys(
      'https://appleid.apple.com/auth/keys',
    ),
  ) {}

  async verify(idToken: string, hints: OAuthHints = {}): Promise<OAuthProfile> {
    const payload = await verifyIdToken(idToken, {
      label: 'Apple',
      clientId: this.clientId,
      issuer: 'https://appleid.apple.com',
      keys: this.keys,
    });
    return {
      provider: this.name,
      providerUserId: payload.sub,
      email: claim(payload.email),
      emailVerified: flag(payload.email_verified),
      // A Apple entrega o nome ao cliente, fora do token.
      name: hints.fullName || null,
      avatarUrl: null,
    };
  }
}
