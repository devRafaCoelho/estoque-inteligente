import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../../../test/test-app.js';

describe('OpenAPI', () => {
  let t: TestApp;
  beforeAll(async () => {
    t = await createTestApp();
  });
  afterAll(() => t.close());

  it('documents /health with the contract schema [CA-16]', async () => {
    const res = await fetch(`${t.url}/api/docs-json`);

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      components: {
        securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
      },
      paths: {
        '/health': {
          get: {
            responses: {
              '200': {
                content: {
                  'application/json': {
                    schema: {
                      properties: { status: { enum: ['ok'] } },
                      required: ['status'],
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
  });

  it('serves the Swagger UI without a token [CA-16]', async () => {
    const res = await fetch(`${t.url}/api/docs`);

    expect(res.status).toBe(200);
    expect(await res.text()).toContain('swagger-ui');
  });
});
