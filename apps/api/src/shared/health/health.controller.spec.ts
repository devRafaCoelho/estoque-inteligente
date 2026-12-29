import { HealthResponseSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/test-app.js';

describe('GET /health', () => {
  let t: TestApp;
  // A configuração de teste aponta para um banco inexistente.
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());

  it('answers 200 with a valid contract while the database is down [CA-08]', async () => {
    const res = await fetch(`${t.url}/health`);

    expect(res.status).toBe(200);
    expect(HealthResponseSchema.strict().parse(await res.json())).toEqual({
      status: 'ok',
    });
  });

  it('does not write a request log [CA-12]', async () => {
    const res = await fetch(`${t.url}/health`);

    expect(res.headers.get('x-request-id')).toBeTruthy();
    expect(t.logs().filter((log) => 'method' in log)).toEqual([]);
  });
});
