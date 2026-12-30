import { randomUUID } from 'node:crypto';
import { SessionResponseSchema } from '@estoque/contracts';
import type { InjectionToken } from '@nestjs/common';
import type pg from 'pg';
import { expect } from 'vitest';
import type { ZodType } from 'zod';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { seedCatalogs } from '../src/shared/database/seed-catalogs.js';
import { OutboxDispatcher } from '../src/shared/outbox/outbox-dispatcher.js';
import { createMigratedDatabase, query } from './database.js';
import { readProblem } from './probe.controller.js';
import { startApiServer } from './api-server.js';

export const PASSWORD = 'Senha@1234';
export const uniqueEmail = () => `${randomUUID()}@example.com`;

/** API com banco próprio e atalhos para testes de contrato. */
export async function startContractApp(
  overrides: [InjectionToken, unknown][] = [],
  env: Record<string, string> = {},
) {
  const db = await createMigratedDatabase();
  const s = await startApiServer(db, [], overrides, env);
  await seedCatalogs(s.get(PrismaService));

  const call = (
    method: string,
    path: string,
    options: {
      token?: string;
      body?: unknown;
      headers?: Record<string, string>;
      /** Omite a chave que as confirmações recebem por padrão. */
      withoutIdempotencyKey?: boolean;
    } = {},
  ) =>
    fetch(s.url + path, {
      method,
      headers: {
        ...(method === 'POST' &&
          path.endsWith('/confirm') &&
          !options.withoutIdempotencyKey && {
            'idempotency-key': randomUUID(),
          }),
        ...Object.fromEntries(
          Object.entries(options.headers ?? {}).map(([name, value]) => [
            name.toLowerCase(),
            value,
          ]),
        ),
        ...(options.token && { Authorization: `Bearer ${options.token}` }),
        ...(options.body !== undefined && {
          'Content-Type': 'application/json',
        }),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });

  /** Exige resposta no status pedido e exatamente dentro do contrato. */
  async function ok<T>(
    pending: Promise<Response>,
    schema: ZodType<T>,
    status = 200,
  ): Promise<T> {
    const res = await pending;
    const body: unknown = await res.json();
    expect({ status: res.status, body }).toMatchObject({ status });
    const parsed = schema.parse(body);
    expect(body).toEqual(parsed);
    return parsed;
  }

  async function fail(
    pending: Promise<Response>,
    status: number,
    detail?: string,
  ) {
    const res = await pending;
    const problem = await readProblem(res);
    expect(problem.status).toBe(status);
    if (detail) expect(problem.detail).toBe(detail);
    return problem;
  }

  const signUp = (email = uniqueEmail()) =>
    ok(
      call('POST', '/api/auth/register', {
        body: { name: 'Ana Souza', email, password: PASSWORD },
      }),
      SessionResponseSchema,
      201,
    );

  /** As rotas constam no OpenAPI. */
  async function expectDocumented(routes: [string, string][]) {
    const doc = (await (await call('GET', '/api/docs-json')).json()) as {
      paths: Record<string, Record<string, unknown>>;
    };
    for (const [method, path] of routes) {
      const documented = path.replace(/:(\w+)/g, '{$1}');
      expect(
        doc.paths[documented]?.[method.toLowerCase()],
        `${method} ${path}`,
      ).toBeDefined();
    }
  }

  return {
    ...s,
    db,
    call,
    ok,
    fail,
    signUp,
    expectDocumented,
    /** Entrega os eventos pendentes do outbox. */
    deliver: () => s.get(OutboxDispatcher).drain(),
    sql: <T extends pg.QueryResultRow = pg.QueryResultRow>(
      text: string,
      params?: unknown[],
    ) => query<T>(db, text, params),
  };
}

export type ContractApp = Awaited<ReturnType<typeof startContractApp>>;
