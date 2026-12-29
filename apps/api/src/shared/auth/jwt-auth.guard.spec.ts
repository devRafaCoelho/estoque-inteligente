import { Controller, Get } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readProblem } from '../../../test/probe.controller.js';
import {
  createTestApp,
  legacyToken,
  TEST_USER,
  type TestApp,
} from '../../../test/test-app.js';
import { CurrentUser, type AuthenticatedUser } from './auth.decorators.js';

@Controller('me')
class MeController {
  @Get()
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }
}

const payload = { sub: TEST_USER.id, email: TEST_USER.email };
const signer = new JwtService({ secret: 'test-secret' });

describe('JwtAuthGuard', () => {
  let t: TestApp;
  const me = (headers: Record<string, string> = {}) =>
    fetch(`${t.url}/me`, { headers });

  beforeAll(async () => {
    t = await createTestApp({ controllers: [MeController] });
  });
  afterAll(() => t.close());

  it('accepts a token signed by the legacy API [CA-13]', async () => {
    const res = await me({ Authorization: `Bearer ${legacyToken()}` });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(TEST_USER);
  });

  it('rejects a missing token [CA-14]', async () => {
    const body = await readProblem(await me());

    expect(body).toMatchObject({
      status: 401,
      detail: 'Token de autenticação ausente',
    });
  });

  it.each([
    [
      'expired',
      signer.sign({ ...payload, exp: Math.floor(Date.now() / 1000) - 60 }),
    ],
    [
      'wrongly signed',
      new JwtService({ secret: 'other-secret' }).sign(payload),
    ],
    [
      'signed with another algorithm',
      signer.sign(payload, { algorithm: 'HS512' }),
    ],
    ['malformed', 'not-a-token'],
  ])('rejects a %s token [CA-14]', async (_name, token) => {
    const body = await readProblem(
      await me({ Authorization: `Bearer ${token}` }),
    );

    expect(body).toMatchObject({
      status: 401,
      detail: 'Token inválido ou expirado',
    });
  });

  it('lets /health through without a token [CA-08]', async () => {
    const res = await fetch(`${t.url}/health`);

    expect(res.status).toBe(200);
  });
});
