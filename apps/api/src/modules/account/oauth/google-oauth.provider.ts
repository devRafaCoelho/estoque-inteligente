import {
  claim,
  flag,
  remoteKeys,
  verifyIdToken,
  type KeySet,
  type OAuthProfile,
  type OAuthProvider,
} from './oauth-provider.js';

export class GoogleOAuthProvider implements OAuthProvider {
  readonly name = 'google';

  constructor(
    private readonly clientId: string | null,
    private readonly keys: KeySet = remoteKeys(
      'https://www.googleapis.com/oauth2/v3/certs',
    ),
  ) {}

  async verify(idToken: string): Promise<OAuthProfile> {
    const payload = await verifyIdToken(idToken, {
      label: 'Google',
      clientId: this.clientId,
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      keys: this.keys,
      // Mesma tolerância de relógio da biblioteca do Google usada no legado.
      clockTolerance: 300,
    });
    return {
      provider: this.name,
      providerUserId: payload.sub,
      email: claim(payload.email),
      emailVerified: flag(payload.email_verified),
      name: claim(payload.name),
      avatarUrl: claim(payload.picture),
    };
  }
}
