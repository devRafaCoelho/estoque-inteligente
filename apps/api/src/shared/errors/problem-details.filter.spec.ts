import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ProbeController,
  ProbeDomainError,
  readProblem,
} from '../../../test/probe.controller.js';
import { createTestApp, type TestApp } from '../../../test/test-app.js';
import { DomainErrorRegistry } from './domain-error.registry.js';
import { toProblemDetails } from './problem.js';

describe('ProblemDetailsFilter', () => {
  let t: TestApp;
  const get = (path: string) => fetch(`${t.url}${path}`, { headers: t.auth });

  beforeAll(async () => {
    t = await createTestApp({ controllers: [ProbeController] });
    t.app.get(DomainErrorRegistry).register(ProbeDomainError, (error) => ({
      status: 409,
      detail: error.message,
    }));
  });
  afterAll(() => t.close());

  it('has its own type for gateway timeouts [CA-04]', () => {
    expect(toProblemDetails({ status: 504 }, '/x').type).toBe(
      'urn:estoque-inteligente:problem:gateway-timeout',
    );
  });

  it('maps an HttpException to problem details [CA-11]', async () => {
    const body = await readProblem(await get('/probe/conflict?x=1'));

    expect(body).toEqual({
      type: 'urn:estoque-inteligente:problem:conflict',
      title: 'Conflito',
      status: 409,
      detail: 'Produto já cadastrado',
      instance: '/probe/conflict',
      error: 'Produto já cadastrado',
    });
  });

  it('keeps the legacy details object [CA-11]', async () => {
    const body = await readProblem(await get('/probe/details'));

    expect(body.details).toEqual({
      code: 'NF_UNSUPPORTED',
      fallback: 'manual',
    });
  });

  it('hides unexpected errors and logs them [CA-10]', async () => {
    const res = await get('/probe/crash');
    const body = await readProblem(res);

    expect(body).toMatchObject({
      status: 500,
      detail: 'Erro interno do servidor',
    });
    expect(JSON.stringify(body)).not.toMatch(/SELECT|stack|at /);
    expect(t.logs()).toContainEqual(
      expect.objectContaining({
        level: 50,
        requestId: res.headers.get('x-request-id'),
        err: expect.anything(),
      }),
    );
  });

  it('maps a unique violation to 409 without database details [CA-11]', async () => {
    const body = await readProblem(await get('/probe/duplicate'));

    expect(body).toMatchObject({ status: 409, detail: 'Registro duplicado' });
    expect(JSON.stringify(body)).not.toContain('users_email_key');
  });

  it('maps a registered domain error [CA-11]', async () => {
    const body = await readProblem(await get('/probe/domain'));

    expect(body).toMatchObject({
      status: 409,
      detail: 'Entrada já confirmada',
    });
  });

  it('answers unknown routes in Portuguese [CA-11]', async () => {
    const body = await readProblem(await get('/missing'));

    expect(body).toMatchObject({ status: 404, detail: 'Rota não encontrada' });
  });

  it.each([
    { payload: '{oops', status: 400, detail: 'Requisição inválida' },
    {
      payload: JSON.stringify({ a: 'x'.repeat(200_000) }),
      status: 413,
      detail: 'Conteúdo muito grande',
    },
  ])(
    'maps body parser failures to $status [CA-11]',
    async ({ payload, status, detail }) => {
      const res = await fetch(`${t.url}/probe/items`, {
        method: 'POST',
        headers: { ...t.auth, 'Content-Type': 'application/json' },
        body: payload,
      });

      expect(await readProblem(res)).toMatchObject({ status, detail });
    },
  );
});
