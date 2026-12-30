import { Controller, Get } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { readProblem } from '../../../test/probe.controller.js';
import {
  createTestApp,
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
// Emitido pelo código da API legada, com validade de 100 anos.
const LEGACY_TOKEN =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2ZjFjMmE0ZS04YjNkLTRjNWUtOWY3MC0xYTJiM2M0ZDVlNmYiLCJlbWFpbCI6ImFuYUBleGFtcGxlLmNvbSIsImlhdCI6MTc5ODU5MjQ1NSwiZXhwIjo0OTU0MzUyNDU1fQ.E2h_vLWsWdL72L5Fq5xdVwXBgW2vb8IL31OU0Peq5CQ';
const signer = new JwtService({ secret: 'test-secret' });

describe('JwtAuthGuard', () => {
  let t: TestApp;
  const me = (headers: Record<string, string> = {}) =>
    fetch(`${t.url}/me`, { headers });

  beforeAll(async () => {
    t = await createTestApp({ controllers: [MeController] });
  });
  afterAll(() => t.close());

  it('accepts a token signed by the legacy API [CA-13] [018 CA-03]', async () => {
    const res = await me({ Authorization: `Bearer ${LEGACY_TOKEN}` });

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
