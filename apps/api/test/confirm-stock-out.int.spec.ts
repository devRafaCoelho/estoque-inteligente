import { randomUUID } from 'node:crypto';
import {
  StockOutConfirmResponseSchema,
  StockOutResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { EvaluateAlerts } from '../src/modules/notifications/application/use-cases/evaluate-alerts.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';

describe('stock-out confirmation route', () => {
  let app: ContractApp;
  let prisma: PrismaService;

  const person = async (quantity = 5) => {
    const { token, user } = await app.signUp();
    const add = async (name: string) =>
      (
        await prisma.product.create({
          data: { userId: user.id, name, quantity },
        })
      ).id;
    const productId = await add('Leite');
    const item = (n: number, extra: object = {}) => ({
      productId,
      name: 'Leite',
      quantity: n,
      unit: 'un',
      ...extra,
    });
    const draft = async () =>
      (
        await app.ok(
          app.call('POST', '/api/stock-outs', {
            token,
            body: { items: [{ productId }] },
          }),
          StockOutResponseSchema,
          201,
        )
      ).stockOut.id;
    const confirm = (id: string, items: object[], key?: string) =>
      app.call('POST', `/api/stock-outs/${id}/confirm`, {
        token,
        body: { items },
        headers: key === undefined ? {} : { 'Idempotency-Key': key },
      });
    const balance = async (id = productId) =>
      (
        await prisma.product.findUniqueOrThrow({ where: { id } })
      ).quantity.toNumber();
    const moves = () =>
      prisma.stockMovement.count({ where: { userId: user.id } });
    return {
      token,
      userId: user.id,
      productId,
      add,
      item,
      draft,
      confirm,
      balance,
      moves,
    };
  };
  const ok = (pending: Promise<Response>) =>
    app.ok(pending, StockOutConfirmResponseSchema);
  const statuses = (results: Response[]) => results.map((r) => r.status).sort();

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('confirms and enforces the rules [CA-04] [CA-05] [CA-06]', async () => {
    const me = await person();
    const id = await me.draft();
    await app.fail(
      me.confirm(id, [me.item(1, { excluded: true })]),
      400,
      'Selecione ao menos um item para confirmar',
    );
    await app.fail(
      me.confirm(id, [me.item(1, { productId: null })]),
      400,
      'Vincule um produto existente para "Leite" antes de confirmar',
    );
    await app.fail(
      me.confirm(id, [me.item(1), me.item(1, { productId: randomUUID() })]),
      404,
      'Produto não encontrado: Leite',
    );
    await app.fail(me.confirm(id, [me.item(8)]), 400);
    expect(await me.balance()).toBe(5);

    const done = await ok(
      me.confirm(id, [
        me.item(2),
        me.item(1, { productId: randomUUID(), excluded: true }),
      ]),
    );
    expect(done).toMatchObject({
      stockOut: { id, status: 'confirmed' },
      products: [{ id: me.productId, quantity: 3 }],
    });
    expect(
      await prisma.stockMovement.count({ where: { stockOutId: id } }),
    ).toBe(1);

    const zeroed = await ok(
      me.confirm(await me.draft(), [me.item(8, { allowZero: true })]),
    );
    expect(zeroed.products[0]?.quantity).toBe(0);
  });

  it('applies a draft once with distinct keys [CA-07]', async () => {
    const me = await person();
    const id = await me.draft();
    const results = await Promise.all([
      me.confirm(id, [me.item(1)]),
      me.confirm(id, [me.item(1)]),
    ]);
    expect(statuses(results)).toEqual([200, 400]);
    expect(await me.balance()).toBe(4);
  });

  it('refuses a confirmation without a key [022 CA-04]', async () => {
    const me = await person();
    const id = await me.draft();

    await app.fail(
      app.call('POST', `/api/stock-outs/${id}/confirm`, {
        token: me.token,
        body: { items: [me.item(1)] },
        withoutIdempotencyKey: true,
      }),
      422,
    );

    expect(await me.balance()).toBe(5);
    expect(await me.moves()).toBe(0);
  });

  it('replays with the same key [CA-08] [CA-10] [CA-11]', async () => {
    const me = await person();
    const id = await me.draft();
    const key = randomUUID();
    await app.fail(me.confirm(id, [me.item(9)], key), 400);

    const first = await me.confirm(id, [me.item(2)], key);
    expect(first.headers.get('idempotent-replayed')).toBeNull();
    const body = await ok(Promise.resolve(first));
    const again = await me.confirm(id, [me.item(2)], key);
    expect(again.headers.get('idempotent-replayed')).toBe('true');
    expect(await ok(Promise.resolve(again))).toEqual(body);
    expect(await me.moves()).toBe(1);

    await app.fail(me.confirm(id, [me.item(3)], key), 422);
    await app.fail(me.confirm(await me.draft(), [me.item(2)], key), 422);
    await app.fail(me.confirm(id, [me.item(2)], 'k'.repeat(256)), 422);
    expect(app.rawLogs.join('')).not.toContain(key);

    const other = await person();
    await ok(other.confirm(await other.draft(), [other.item(1)], key));
  });

  it('answers parallel retries alike [CA-09]', async () => {
    const me = await person();
    const id = await me.draft();
    const [a, b] = await Promise.all([
      ok(me.confirm(id, [me.item(2)], 'same')),
      ok(me.confirm(id, [me.item(2)], 'same')),
    ]);
    expect(a).toEqual(b);
    expect(await me.moves()).toBe(1);
  });

  it('serializes drafts over the same products [CA-12]', async () => {
    const me = await person(10);
    const ids = await Promise.all([
      me.draft(),
      me.draft(),
      me.draft(),
      me.draft(),
    ]);
    await Promise.all([
      ok(me.confirm(ids[0] ?? '', [me.item(3)])),
      ok(me.confirm(ids[1] ?? '', [me.item(4)])),
    ]);
    expect(await me.balance()).toBe(3);

    const second = await me.add('Arroz');
    const pair = [me.item(1), me.item(1, { productId: second })];
    await Promise.all([
      ok(me.confirm(ids[2] ?? '', pair)),
      ok(me.confirm(ids[3] ?? '', [...pair].reverse())),
    ]);
    expect([await me.balance(), await me.balance(second)]).toEqual([1, 8]);
  });

  it('raises alerts without depending on them [CA-13]', async () => {
    const me = await person();
    await ok(me.confirm(await me.draft(), [me.item(5)]));
    await app.deliver();
    await vi.waitFor(
      async () =>
        expect(
          await prisma.notification.count({
            where: { productId: me.productId },
          }),
        ).toBe(1),
      { timeout: 5000 },
    );

    const other = await person();
    const id = await other.draft();
    const spy = vi
      .spyOn(app.get(EvaluateAlerts), 'execute')
      .mockRejectedValue(new Error('down'));
    try {
      await ok(other.confirm(id, [other.item(1)]));
      await app.deliver();
      await vi.waitFor(() => expect(spy).toHaveBeenCalled());
    } finally {
      spy.mockRestore();
    }
  });

  it('drops keys with the account [CA-14]', async () => {
    const me = await person();
    await ok(me.confirm(await me.draft(), [me.item(1)], 'k'));
    const count = () =>
      prisma.idempotencyKey.count({ where: { userId: me.userId } });
    expect(await count()).toBe(1);
    expect(
      (await app.call('DELETE', '/api/users/me', { token: me.token })).status,
    ).toBe(200);
    expect(await count()).toBe(0);
  });

  it('accepts legacy drafts and is documented [CA-16]', async () => {
    const me = await person();
    const { id } = await prisma.stockOut.create({
      data: {
        userId: me.userId,
        source: 'natural_language',
        rawInput: '1 leite',
        rawPayload: { parser: 'heuristic', matchedCount: 1 },
        stockOutItems: {
          create: {
            productId: me.productId,
            name: 'Leite',
            quantity: 1,
            availableQty: 5,
          },
        },
      },
    });
    const { stockOut } = await app.ok(
      app.call('GET', `/api/stock-outs/${id}`, { token: me.token }),
      StockOutResponseSchema,
    );
    await ok(me.confirm(id, stockOut.items));
    await app.expectDocumented([['POST', '/api/stock-outs/:id/confirm']]);
    const doc = await (await app.call('GET', '/api/docs-json')).text();
    expect(doc).toContain('Idempotency-Key');
  });
});
