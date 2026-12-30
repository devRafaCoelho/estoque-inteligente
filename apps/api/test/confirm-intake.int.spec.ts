import { randomUUID } from 'node:crypto';
import {
  HouseholdResponseSchema,
  IntakeConfirmResponseSchema,
  IntakeResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { IntakeDraftsFacade } from '../src/modules/inventory/adapters/in/intake-drafts.facade.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';

const item = (name: string, quantity: number, extra: object = {}) => ({
  name,
  quantity,
  unit: 'un',
  ...extra,
});

describe('intake confirmation route', () => {
  let app: ContractApp;
  let prisma: PrismaService;

  const person = async () => {
    const { token, user } = await app.signUp();
    const draft = async (items: object[] = [item('Arroz', 1)]) =>
      (
        await app.ok(
          app.call('POST', '/api/intakes', {
            token,
            body: { storeName: 'Mercado', items },
          }),
          IntakeResponseSchema,
          201,
        )
      ).intake.id;
    const confirm = (
      id: string,
      items: object[],
      key?: string,
      extra: object = {},
    ) =>
      app.call('POST', `/api/intakes/${id}/confirm`, {
        token,
        body: { items, ...extra },
        headers: key === undefined ? {} : { 'Idempotency-Key': key },
      });
    const products = () =>
      prisma.product.findMany({ where: { userId: user.id } });
    const add = async (quantity: number) =>
      (
        await prisma.product.create({
          data: { userId: user.id, name: 'Arroz', quantity },
        })
      ).id;
    return { token, userId: user.id, draft, confirm, products, add };
  };
  const ok = (pending: Promise<Response>) =>
    app.ok(pending, IntakeConfirmResponseSchema);

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('adds stock after refusing invalid bodies [CA-01] [CA-05] [CA-06]', async () => {
    const me = await person();
    const productId = await me.add(2);
    const id = await me.draft();
    await app.fail(
      me.confirm(id, [item('Arroz', 1, { excluded: true })]),
      400,
      'Selecione ao menos um item para confirmar',
    );
    await app.fail(
      me.confirm(id, [
        item('Arroz', 3),
        item('Sumido', 1, { productId: randomUUID() }),
      ]),
      404,
      'Produto vinculado não encontrado: Sumido',
    );
    expect((await me.products())[0]?.quantity.toNumber()).toBe(2);

    const done = await ok(
      me.confirm(id, [
        item('Arroz', 3, { productId, category: 'grocery' }),
        item('Fora', 1, { productId: randomUUID(), excluded: true }),
      ]),
    );
    expect(done).toMatchObject({
      intake: { id, status: 'confirmed' },
      products: [{ id: productId, quantity: 5, category: 'grocery' }],
      purchase: null,
    });
    expect(done.products[0]?.lastPurchasedAt).not.toBeNull();
    expect(
      await prisma.stockMovement.findFirst({ where: { intakeId: id } }),
    ).toMatchObject({ type: 'in', note: 'Entrada manual' });
  });

  it('creates one product for parallel household drafts [CA-02]', async () => {
    const owner = await person();
    const member = await person();
    const { household } = await app.ok(
      app.call('POST', '/api/households', {
        token: owner.token,
        body: { name: 'Casa' },
      }),
      HouseholdResponseSchema,
      201,
    );
    await prisma.householdMember.create({
      data: {
        householdId: household.id,
        userId: member.userId,
        role: 'member',
      },
    });
    const [a, b] = await Promise.all([owner.draft(), member.draft()]);
    await Promise.all([
      ok(owner.confirm(a, [item('Granola', 2)])),
      ok(member.confirm(b, [item('Granola', 3)])),
    ]);
    const rows = await prisma.product.findMany({
      where: { householdId: household.id },
    });
    expect(rows.map((r) => r.quantity.toNumber())).toEqual([5]);
  });

  it('records the purchase for finance [CA-03]', async () => {
    const me = await person();
    const done = await ok(
      me.confirm(await me.draft(), [
        item('Leite', 2, { unitPrice: 4.5 }),
        item('Pão', 1),
        item('Fora', 1, { unitPrice: 100, excluded: true }),
      ]),
    );
    expect(done.purchase).toMatchObject({
      totalAmount: 9,
      storeName: 'Mercado',
    });
    await app.deliver();
    const line = await prisma.purchaseItem.findFirstOrThrow({
      where: { purchaseId: done.purchase?.id },
    });
    expect(line.productId).toBe(done.products[0]?.id);

    const res = await app.call('GET', '/api/finance/summary', {
      token: me.token,
    });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ month: { total: 9, count: 1 } });

    const dated = await ok(
      me.confirm(
        await me.draft(),
        [item('Leite', 1, { unitPrice: 5 })],
        undefined,
        {
          purchasedAt: '2026-11-10',
        },
      ),
    );
    expect(dated.purchase?.purchasedAt).toBe('2026-11-10T00:00:00.000Z');
  });

  it('applies once with distinct or equal keys [CA-07] [CA-08] [CA-09]', async () => {
    const me = await person();
    const items = [item('Arroz', 1, { unitPrice: 2 })];
    const plain = await me.draft();
    const results = await Promise.all([
      me.confirm(plain, items),
      me.confirm(plain, items),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 400]);

    const keyed = await me.draft();
    const [a, b] = await Promise.all([
      ok(me.confirm(keyed, items, 'k')),
      ok(me.confirm(keyed, items, 'k')),
    ]);
    expect(a).toEqual(b);
    const again = await me.confirm(keyed, items, 'k');
    expect(again.headers.get('idempotent-replayed')).toBe('true');
    expect(await ok(Promise.resolve(again))).toEqual(a);
    expect((await me.products())[0]?.quantity.toNumber()).toBe(2);
  });

  it('refuses a confirmation without a key [022 CA-04]', async () => {
    const me = await person();
    await me.add(2);
    const id = await me.draft();

    const problem = await app.fail(
      app.call('POST', `/api/intakes/${id}/confirm`, {
        token: me.token,
        body: { items: [item('Arroz', 1)] },
        withoutIdempotencyKey: true,
      }),
      422,
    );

    expect(problem.errors?.[0]?.field).toBe('Idempotency-Key');
    expect((await me.products())[0]?.quantity.toNumber()).toBe(2);
  });

  it('confirms a draft stored in the legacy format [CA-16]', async () => {
    const me = await person();
    const { id } = await prisma.stockIntake.create({
      data: {
        userId: me.userId,
        source: 'receipt_photo',
        rawPayload: { parser: 'gemini', storeName: 'Antiga' },
        stockIntakeItems: {
          create: { name: 'Café', quantity: 1, unitPrice: 20, category: null },
        },
      },
    });
    const { intake } = await app.ok(
      app.call('GET', `/api/intakes/${id}`, { token: me.token }),
      IntakeResponseSchema,
    );
    expect((await ok(me.confirm(id, intake.items))).purchase).toMatchObject({
      totalAmount: 20,
      storeName: 'Antiga',
    });
    await app.expectDocumented([['POST', '/api/intakes/:id/confirm']]);
  });

  it('confirms 200 items well within the time limit', async () => {
    const me = await person();
    const items = Array.from({ length: 200 }, (_, i) =>
      item(`Produto ${i}`, 1, { unitPrice: 1.5 }),
    );
    const id = await me.draft(items);
    const start = Date.now();
    const done = await ok(me.confirm(id, items, 'big'));
    expect(Date.now() - start).toBeLessThan(10_000);
    expect(done.products).toHaveLength(200);
    expect(done.purchase?.totalAmount).toBe(300);
  });

  it('only lets the assistant create drafts', () => {
    expect(
      Object.getOwnPropertyNames(IntakeDraftsFacade.prototype).sort(),
    ).toEqual(['constructor', 'proposeFromChat', 'proposeStockOutFromChat']);
  });
});
