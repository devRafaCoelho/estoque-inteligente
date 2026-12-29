import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { legacyVerify, TEST_USER } from '../../../test/test-app.js';
import { testConfig } from '../../../test/test-config.js';
import { TokenIssuer } from './token-issuer.js';

const issuer = (expiration: string) =>
  new TokenIssuer(
    new JwtService({ secret: 'test-secret' }),
    testConfig({ JWT_EXPIRATION: expiration }),
  );

describe('TokenIssuer', () => {
  it('issues a token the legacy verifier accepts [CA-03]', () => {
    const payload = legacyVerify(issuer('2h').issue(TEST_USER));

    expect(payload).toMatchObject({
      sub: TEST_USER.id,
      email: TEST_USER.email,
    });
    expect(Number(payload.exp) - Number(payload.iat)).toBe(7200);
  });

  it('refuses an invalid expiration at startup', () => {
    expect(() => issuer('forever')).toThrow();
  });
});
