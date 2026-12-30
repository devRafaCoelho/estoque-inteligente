import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../test/test-app.js';

describe('CORS', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp({
      env: { CORS_ORIGIN: 'http://localhost:5173,https://app.test' },
    });
  });
  afterAll(() => t.close());

  it('allows a preflight from a configured origin [CA-15]', async () => {
    const res = await fetch(`${t.url}/health`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://app.test',
        'Access-Control-Request-Method': 'GET',
      },
    });

    expect(res.headers.get('access-control-allow-origin')).toBe(
      'https://app.test',
    );
  });

  it.each(['https://localhost', 'capacitor://localhost'])(
    'allows the native origin %s [CA-02]',
    async (origin) => {
      const res = await fetch(`${t.url}/health`, {
        headers: { Origin: origin },
      });
      expect(res.headers.get('access-control-allow-origin')).toBe(origin);
    },
  );

  it('exposes the correlation id to the browser [CA-15]', async () => {
    const res = await fetch(`${t.url}/health`, {
      headers: { Origin: 'https://app.test' },
    });

    expect(res.headers.get('access-control-expose-headers')).toBe(
      'X-Request-Id,Idempotent-Replayed',
    );
  });

  it('does not allow an unknown origin [CA-15]', async () => {
    const res = await fetch(`${t.url}/health`, {
      headers: { Origin: 'https://evil.test' },
    });

    expect(res.headers.get('access-control-allow-origin')).toBeNull();
  });

  it('accepts requests without an origin [CA-15]', async () => {
    const res = await fetch(`${t.url}/health`);

    expect(res.status).toBe(200);
  });
});
