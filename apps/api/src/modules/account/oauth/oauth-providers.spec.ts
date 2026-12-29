import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
} from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { AppleOAuthProvider } from './apple-oauth.provider.js';
import { GoogleOAuthProvider } from './google-oauth.provider.js';
import type { KeySet } from './oauth-provider.js';

let keys: KeySet;
let privateKey: CryptoKey;
const now = () => Math.floor(Date.now() / 1000);

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256' }],
  });
});

const sign = (claims: JWTPayload, key = privateKey) =>
  new SignJWT({
    sub: 'sub-1',
    aud: 'client',
    exp: now() + 600,
    email: 'ana@example.com',
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .sign(key);

describe.each([
  {
    name: 'google',
    label: 'Google',
    iss: 'https://accounts.google.com',
    make: (id: string | null) => new GoogleOAuthProvider(id, keys),
  },
  {
    name: 'apple',
    label: 'Apple',
    iss: 'https://appleid.apple.com',
    make: (id: string | null) => new AppleOAuthProvider(id, keys),
  },
])('$name provider', ({ name, label, iss, make }) => {
  it('returns a normalized profile for a valid token [CA-08]', async () => {
    const token = await sign({
      iss,
      email_verified: name === 'apple' ? 'true' : true,
      name: 'Ana',
      picture: 'https://img.test/a',
    });

    expect(await make('client').verify(token, { fullName: 'Ana' })).toEqual({
      provider: name,
      providerUserId: 'sub-1',
      email: 'ana@example.com',
      emailVerified: true,
      name: 'Ana',
      avatarUrl: name === 'google' ? 'https://img.test/a' : null,
    });
  });

  it.each<[string, JWTPayload]>([
    ['audience', { aud: 'other' }],
    ['issuer', { iss: 'https://evil.test' }],
    ['expiry', { exp: now() - 3600 }],
    ['missing expiry', { exp: undefined }],
  ])('rejects a token with a bad %s [CA-08]', async (_case, claims) => {
    await expect(
      make('client').verify(await sign({ iss, ...claims })),
    ).rejects.toMatchObject({
      kind: 'unauthenticated',
      message: `Token ${label} inválido ou expirado`,
    });
  });

  it('rejects a foreign signature and a missing subject [CA-08]', async () => {
    const other = await generateKeyPair('RS256');

    await expect(
      make('client').verify(await sign({ iss }, other.privateKey)),
    ).rejects.toMatchObject({ kind: 'unauthenticated' });
    await expect(
      make('client').verify(await sign({ iss, sub: undefined })),
    ).rejects.toThrow(`Token ${label} inválido`);
  });

  it('reports an unconfigured provider as unavailable [CA-08]', async () => {
    await expect(make(null).verify('x')).rejects.toMatchObject({
      kind: 'unavailable',
      message: `Login com ${label} não configurado no servidor`,
    });
  });
});
