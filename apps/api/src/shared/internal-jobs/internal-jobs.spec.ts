import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
  type JWTVerifyGetKey,
} from 'jose';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseConfig } from '../config/config.js';
import {
  GITHUB_ISSUER,
  InternalJobsAuth,
  JOBS_AUDIENCE,
} from './internal-jobs.js';

const secret = 's'.repeat(32);
let keys: JWTVerifyGetKey;
let privateKey: CryptoKey;
const now = () => Math.floor(Date.now() / 1000);

beforeAll(async () => {
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(pair.publicKey)), kid: 'k1', alg: 'RS256' }],
  });
});

const sign = (claims: JWTPayload = {}, key = privateKey) =>
  new SignJWT({
    iss: GITHUB_ISSUER,
    aud: JOBS_AUDIENCE,
    exp: now() + 300,
    repository_id: '42',
    repository: 'me/app',
    ref: 'refs/heads/main',
    workflow_ref: 'me/app/.github/workflows/jobs.yml@refs/heads/main',
    ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'k1' })
    .sign(key);

const auth = (s: string | null = secret, id: string | null = '42') =>
  new InternalJobsAuth({ secret: s, githubRepositoryId: id }, keys);

describe('InternalJobsAuth', () => {
  it('is disabled without configuration [CA-10]', async () => {
    await expect(
      auth(null, null).authorize(`Bearer ${secret}`),
    ).rejects.toMatchObject({ status: 503 });
  });

  it('accepts the shared secret [CA-10]', async () => {
    await expect(
      auth(secret, null).authorize(`Bearer ${secret}`),
    ).resolves.toBeUndefined();
  });

  it.each([undefined, 'Bearer wrong', `Basic ${secret}`, `Bearer ${secret} x`])(
    'rejects the header %s [CA-10]',
    async (header) => {
      await expect(auth().authorize(header)).rejects.toMatchObject({
        status: 401,
      });
    },
  );

  it('accepts the jobs workflow on main [CA-10]', async () => {
    await expect(
      auth(null).authorize(`Bearer ${await sign()}`),
    ).resolves.toBeUndefined();
  });

  it.each<[string, JWTPayload]>([
    ['another repository', { repository_id: '43' }],
    ['another branch', { ref: 'refs/heads/dev' }],
    [
      'another workflow',
      { workflow_ref: 'me/app/.github/workflows/ci.yml@refs/heads/main' },
    ],
    ['another audience', { aud: 'other' }],
    ['another issuer', { iss: 'https://evil.example.com' }],
    ['an expired token', { exp: now() - 600 }],
  ])('rejects %s [CA-10]', async (_name, claims) => {
    await expect(
      auth().authorize(`Bearer ${await sign(claims)}`),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('rejects a forged signature [CA-10]', async () => {
    const other = await generateKeyPair('RS256');
    await expect(
      auth().authorize(`Bearer ${await sign({}, other.privateKey)}`),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('requires a long secret', () => {
    expect(() =>
      parseConfig({
        DATABASE_URL: 'postgresql://localhost/db',
        JWT_SECRET: 'x',
        INTERNAL_JOBS_SECRET: 'short',
      }),
    ).toThrow('INTERNAL_JOBS_SECRET');
  });
});
