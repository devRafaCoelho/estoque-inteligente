import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApiClient } from './client';
import {
  ApiError,
  detailedErrorMessage,
  errorMessage,
  isTransientError,
} from './errors';

const Schema = z.object({ ok: z.boolean() });

function setup(status: number, body: unknown) {
  const fetcher = vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { 'x-request-id': 'req-1' },
      }),
  );
  const onUnauthorized = vi.fn();
  const report = vi.fn();
  const client = createApiClient({
    baseUrl: 'https://api.test',
    fetcher,
    token: () => 'tkn',
    onUnauthorized,
    report,
  });
  return { client, fetcher, onUnauthorized, report };
}

const failure = (pending: Promise<unknown>) =>
  pending.then(
    () => {
      throw new Error('esperava falha');
    },
    (error: ApiError) => error,
  );

describe('api client', () => {
  it('sends auth, query and idempotency key [CA-02]', async () => {
    const { client, fetcher } = setup(200, { ok: true });
    await expect(
      client.post(
        '/api/x',
        Schema,
        { a: 1 },
        { query: { q: ' a ', empty: '' }, idempotencyKey: 'k' },
      ),
    ).resolves.toEqual({ ok: true });
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe('https://api.test/api/x?q=a');
    expect(init?.headers).toMatchObject({
      Authorization: 'Bearer tkn',
      'Idempotency-Key': 'k',
      'Content-Type': 'application/json',
    });
  });

  it('rejects and reports responses outside the contract [CA-02]', async () => {
    const { client, report } = setup(200, { ok: 'yes' });
    const error = await failure(client.get('/api/x', Schema));
    expect(error.kind).toBe('contract');
    expect(report).toHaveBeenCalledWith(expect.any(Error), {
      requestId: 'req-1',
    });
  });

  it('reads problem details [CA-03]', async () => {
    const { client } = setup(422, {
      type: 'urn:x',
      title: 'Dados inválidos',
      status: 422,
      detail: 'Dados inválidos',
      errors: [{ field: 'name', message: 'Informe o nome' }],
      code: 'nf_captcha',
    });
    const error = await failure(client.get('/api/x', Schema));
    expect(errorMessage(error, 'f')).toBe('Dados inválidos');
    expect(detailedErrorMessage(error, 'f')).toBe('Informe o nome');
    expect(error.extensions).toEqual({ code: 'nf_captcha' });
    expect(errorMessage(new Error('x'), 'f')).toBe('f');
  });

  it('still reads the legacy error shape [CA-03]', () => {
    const error = ApiError.fromResponse(502, {
      error: 'Falhou',
      details: { code: 'nf_captcha', fallback: 'photo', supported: 3 },
    });
    expect(error.message).toBe('Falhou');
    expect(error.extensions).toEqual({ code: 'nf_captcha', fallback: 'photo' });
    expect(ApiError.fromResponse(500, '<html>').message).toBe(
      'Erro na requisição (500)',
    );
  });

  it('ends the session on 401 except for credentials [CA-04]', async () => {
    const { client, onUnauthorized } = setup(401, { detail: 'Não' });
    await failure(client.post('/api/auth/login', Schema, {}));
    expect(onUnauthorized).not.toHaveBeenCalled();
    await failure(client.get('/api/auth/me', Schema));
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it('marks network failures as transient', async () => {
    const { client, fetcher } = setup(200, {});
    fetcher.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    expect(isTransientError(await failure(client.get('/x', Schema)))).toBe(
      true,
    );
  });
});
