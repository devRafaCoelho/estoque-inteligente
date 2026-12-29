import {
  DraftClearResponseSchema,
  StockOutListResponseSchema,
  StockOutResponseSchema,
} from '@estoque/contracts';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { CreateStockOutDraft } from '../src/modules/inventory/application/use-cases/create-stock-out-draft.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';

const BASE = '/api/stock-outs';

describe('stock-out draft routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;

  const person = async (name = 'Leite', quantity = 2) => {
    const { token, user } = await app.signUp();
    const { id } = await prisma.product.create({
      data: { userId: user.id, name, quantity },
    });
    return { token, userId: user.id, productId: id };
  };
  type Person = Awaited<ReturnType<typeof person>>;
  const call = (who: Person, method: string, path = '', body?: object) =>
    app.call(method, BASE + path, { token: who.token, body });
  const one = async (pending: Promise<Response>, status = 200) =>
    (await app.ok(pending, StockOutResponseSchema, status)).stockOut;
  const create = (who: Person) =>
    one(call(who, 'POST', '', { items: [{ productId: who.productId }] }), 201);
  const list = (who: Person, query = '') =>
    app.ok(call(who, 'GET', query), StockOutListResponseSchema);
  const balance = async (id: string) =>
    (
      await prisma.product.findUniqueOrThrow({ where: { id } })
    ).quantity.toNumber();

  beforeAll(async () => {
    app = await startContractApp([], { AI_PARSE_DAILY_LIMIT: '2' });
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('drafts from text without changing stock [CA-01] [CA-02]', async () => {
    const me = await person();
    const parse = (text: string) => call(me, 'POST', '/parse-text', { text });

    expect(await one(parse('dê baixa em 3 leite'), 201)).toMatchObject({
      source: 'natural_language',
      status: 'draft',
      parser: 'heuristic',
      items: [
        {
          productId: me.productId,
          quantity: 3,
          availableQty: 2,
          warning: 'exceeds_stock',
        },
      ],
    });
    expect(await balance(me.productId)).toBe(2);
    await app.fail(
      parse('dê baixa em 1 xilofone'),
      422,
      'Nenhum produto do texto foi encontrado no estoque. Confira os nomes e tente novamente.',
    );
  });

  it('shares the daily limit with intakes [CA-03]', async () => {
    const me = await person();
    for (let i = 0; i < 2; i++) {
      const res = await app.call('POST', '/api/intakes/parse-text', {
        token: me.token,
        body: { text: '2 leite' },
      });
      expect(res.status).toBe(201);
    }
    await app.fail(
      call(me, 'POST', '/parse-text', { text: 'dê baixa em 1 leite' }),
      429,
    );
  });

  it('uses the usual quantity for chosen products [CA-04]', async () => {
    const me = await person('Leite', 10);
    await prisma.product.update({
      where: { id: me.productId },
      data: { avgWeeklyUsage: 2, consumptionCycleDays: 7 },
    });
    const fresh = await prisma.product.create({
      data: { userId: me.userId, name: 'Arroz', quantity: 5, unit: 'kg' },
    });

    const draft = await one(
      call(me, 'POST', '', {
        source: 'nudge',
        items: [{ productId: me.productId }, { productId: fresh.id }],
      }),
      201,
    );
    expect(draft).toMatchObject({
      source: 'nudge',
      items: [
        { name: 'Leite', quantity: 2, unit: 'un' },
        { name: 'Arroz', quantity: 1, unit: 'kg' },
      ],
    });
  });

  it('lists only own drafts by cursor [CA-06]', async () => {
    const me = await person();
    const other = await person();
    const ids = [(await create(me)).id, (await create(me)).id];
    const foreign = await create(other);

    const first = await list(me, '?limit=1');
    const second = await list(me, `?limit=1&cursor=${first.nextCursor}`);
    expect(
      [...first.stockOuts, ...second.stockOuts].map((s) => s.id).sort(),
    ).toEqual(ids.sort());
    expect(second.nextCursor).toBeNull();
    await app.fail(
      call(me, 'GET', `/${foreign.id}`),
      404,
      'Baixa não encontrada',
    );
    await app.fail(call(me, 'GET', '?status=x'), 400, 'Status inválido');
  });

  it('edits with the real balance and protects closed drafts [CA-07] [CA-08]', async () => {
    const me = await person();
    const other = await person();
    const draft = await create(me);
    const path = `/${draft.id}`;
    const edit = (extra: object) =>
      call(me, 'PATCH', path, { items: [{ ...draft.items[0], ...extra }] });

    await app.fail(edit({ productId: other.productId }), 404);
    const edited = await one(
      edit({ quantity: 5, availableQty: 100, warning: null }),
    );
    expect(edited.items[0]).toMatchObject({
      id: draft.items[0]?.id,
      availableQty: 2,
      warning: 'exceeds_stock',
    });

    await prisma.stockOut.update({
      where: { id: draft.id },
      data: { status: 'confirmed' },
    });
    await app.fail(edit({}), 400, 'Só é possível editar baixas em rascunho');
    await app.fail(
      call(me, 'POST', `${path}/cancel`),
      400,
      'Só é possível cancelar baixas em rascunho',
    );
    expect((await one(call(me, 'GET', path))).status).toBe('confirmed');

    const next = await create(me);
    expect((await one(call(me, 'POST', `/${next.id}/cancel`))).status).toBe(
      'cancelled',
    );
    await create(me);
    await create(me);
    expect(
      await app.ok(
        call(me, 'POST', '/clear-drafts', {}),
        DraftClearResponseSchema,
      ),
    ).toEqual({ cleared: 2 });
  });

  it('bounds size, queries and logs [CA-13]', async () => {
    const me = await person('Zyxwvut');
    await prisma.product.createMany({
      data: Array.from({ length: 50 }, (_, i) => ({
        userId: me.userId,
        name: `Zyxwvut ${i}`,
        quantity: 3,
      })),
    });
    const ids = (
      await prisma.product.findMany({ where: { userId: me.userId } })
    ).map((p) => p.id);
    const useCase = app.get(CreateStockOutDraft);
    const scope = { userId: me.userId, householdId: null };
    const run = (size: number) =>
      useCase.execute(scope, {
        source: 'manual',
        items: ids.slice(0, size).map((productId) => ({ productId })),
      });
    await run(1);
    const count = async (size: number) => {
      const spy = vi.spyOn(pg.Client.prototype, 'query');
      try {
        await run(size);
        return spy.mock.calls.length;
      } finally {
        spy.mockRestore();
      }
    };
    const small = await count(2);
    expect(small).toBeGreaterThan(0);
    expect(await count(50)).toBe(small);

    await one(call(me, 'POST', '/parse-text', { text: '2 Zyxwvut' }), 201);
    expect(app.rawLogs.join('')).toContain('inventory.stock_out_drafted');
    expect(app.rawLogs.join('')).not.toContain('Zyxwvut');
    await app.fail(
      call(me, 'POST', '', {
        items: Array(201).fill({ productId: me.productId }),
      }),
      422,
    );
  });

  it('moves the routes out of legacy [CA-14]', async () => {
    const { token } = await app.signUp();
    await app.expectMigrated(
      [
        ['GET', BASE],
        ['POST', BASE],
        ['POST', `${BASE}/clear-drafts`],
        ['POST', `${BASE}/parse-text`],
        ['GET', `${BASE}/:id`],
        ['PATCH', `${BASE}/:id`],
        ['POST', `${BASE}/:id/cancel`],
      ],
      token,
    );
  });
});
