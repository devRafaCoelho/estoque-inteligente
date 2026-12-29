import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  ProbeController,
  readProblem,
} from '../../../test/probe.controller.js';
import { createTestApp, type TestApp } from '../../../test/test-app.js';

describe('contract validation', () => {
  let t: TestApp;
  const post = (body: unknown) =>
    fetch(`${t.url}/probe/items`, {
      method: 'POST',
      headers: { ...t.auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  beforeAll(async () => {
    t = await createTestApp({ controllers: [ProbeController] });
  });
  afterAll(() => t.close());

  it('rejects an invalid body with field errors in Portuguese [CA-09]', async () => {
    const body = await readProblem(
      await post({ name: 'Arroz', quantity: 'many' }),
    );

    expect(body).toMatchObject({
      status: 422,
      type: 'urn:estoque-inteligente:problem:validation-error',
      detail: 'Dados inválidos',
    });
    expect(body.errors).toEqual([
      { field: 'quantity', message: expect.stringMatching(/inválid/i) },
    ]);
    expect(body.details).toEqual([`quantity: ${body.errors?.[0]?.message}`]);
  });

  it('drops unknown fields [CA-09]', async () => {
    const res = await post({ name: 'Arroz', quantity: 2, admin: true });

    expect(await res.json()).toEqual({ name: 'Arroz', quantity: 2 });
  });

  it('turns a response outside the contract into a generic 500 [CA-10]', async () => {
    const body = await readProblem(
      await fetch(`${t.url}/probe/broken-response`, { headers: t.auth }),
    );

    expect(body).toMatchObject({
      status: 500,
      detail: 'Erro interno do servidor',
    });
    expect(JSON.stringify(body)).not.toMatch(/internal-state|Serialization/);
  });
});
