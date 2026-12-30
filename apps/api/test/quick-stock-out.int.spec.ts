import { ProductResponseSchema } from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  STOCK_ALERTS,
  type StockAlerts,
} from '../src/modules/catalog/catalog.collaborators.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';

describe('quick stock-out routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;

  const person = async (quantity: number) => {
    const { token, user } = await app.signUp();
    const { id } = await prisma.product.create({
      data: { userId: user.id, name: 'Leite', quantity },
    });
    const post = (action: string, body: object = {}, target = id) =>
      app.call('POST', `/api/products/${target}/${action}`, { token, body });
    return {
      token,
      id,
      userId: user.id,
      consume: (amount: number) => post('consume', { quantity: amount }),
      markOut: (target = id) => post('mark-out', {}, target),
      balance: async () =>
        (
          await prisma.product.findUniqueOrThrow({ where: { id } })
        ).quantity.toNumber(),
      movements: () =>
        prisma.stockMovement.findMany({ where: { productId: id } }),
    };
  };
  const product = async (pending: Promise<Response>) =>
    (await app.ok(pending, ProductResponseSchema)).product;

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('consumes within the balance [CA-09]', async () => {
    const me = await person(5);
    expect(await product(me.consume(2))).toMatchObject({
      id: me.id,
      quantity: 3,
    });
    expect(await me.movements()).toMatchObject([
      { type: 'out', note: 'Baixa manual' },
    ]);
    expect(
      await prisma.stockBalanceAudit.findFirst({
        where: { productId: me.id, origin: 'quick_consume' },
      }),
    ).toMatchObject({ actorId: me.userId });
    await app.fail(
      me.consume(10),
      400,
      'Quantidade a consumir (10) maior que o estoque atual (3)',
    );
    await app.fail(me.consume(0), 422);
  });

  it('marks out and raises the alert [CA-10] [CA-12]', async () => {
    const me = await person(4);
    expect(await product(me.markOut())).toMatchObject({
      quantity: 0,
      stockStatus: 'out',
    });
    expect((await product(me.markOut())).quantity).toBe(0);
    const movements = await me.movements();
    expect(movements.map((m) => m.quantity.toNumber())).toEqual([4]);
    await app.deliver();
    await vi.waitFor(
      async () =>
        expect(
          await prisma.notification.count({ where: { productId: me.id } }),
        ).toBe(1),
      { timeout: 5000 },
    );
  });

  it('keeps the response when alerts fail [CA-12]', async () => {
    const me = await person(4);
    const spy = vi
      .spyOn(app.get<StockAlerts>(STOCK_ALERTS), 'evaluate')
      .mockRejectedValue(new Error('down'));
    try {
      expect((await product(me.markOut())).quantity).toBe(0);
      await app.deliver();
      await vi.waitFor(() =>
        expect(app.logs()).toContainEqual(
          expect.objectContaining({ event: 'outbox.delivery_failed' }),
        ),
      );
    } finally {
      spy.mockRestore();
    }
  });

  it('serializes parallel consumption [CA-11]', async () => {
    const roomy = await person(10);
    await Promise.all([product(roomy.consume(3)), product(roomy.consume(4))]);
    expect(await roomy.balance()).toBe(3);

    const tight = await person(5);
    const results = await Promise.all([tight.consume(3), tight.consume(4)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
    expect(await tight.movements()).toHaveLength(1);
  });

  it('hides foreign products and leaves legacy [CA-14]', async () => {
    const me = await person(5);
    const other = await person(5);
    await app.fail(me.markOut(other.id), 404, 'Produto não encontrado');
    await app.fail(me.markOut('nope'), 404, 'Produto não encontrado');
    await app.expectMigrated(
      [
        ['POST', '/api/products/:id/consume'],
        ['POST', '/api/products/:id/mark-out'],
      ],
      me.token,
    );
  });
});
