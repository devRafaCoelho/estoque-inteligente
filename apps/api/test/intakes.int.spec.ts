import {
  DraftClearResponseSchema,
  HouseholdResponseSchema,
  IntakeListResponseSchema,
  IntakeResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';

const items = [{ name: 'Arroz', quantity: 2, unit: 'kg', unitPrice: 5.5 }];

describe('intake draft routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;

  const create = async (token: string, body: object = { items }) =>
    (
      await app.ok(
        app.call('POST', '/api/intakes', { token, body }),
        IntakeResponseSchema,
        201,
      )
    ).intake;
  const list = (token: string, query = '') =>
    app.ok(
      app.call('GET', `/api/intakes${query}`, { token }),
      IntakeListResponseSchema,
    );

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('creates a manual draft without changing stock [CA-09]', async () => {
    const { token, user } = await app.signUp();
    const product = await prisma.product.create({
      data: { userId: user.id, name: 'Arroz', quantity: 3, unit: 'kg' },
    });

    const intake = await create(token, {
      storeName: 'Mercado',
      items: [{ ...items[0], productId: product.id }],
    });

    expect(intake).toMatchObject({
      source: 'manual',
      status: 'draft',
      storeName: 'Mercado',
      mediaUrl: null,
      items: [{ productId: product.id, quantity: 2, unitPrice: 5.5 }],
    });
    const after = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
    });
    expect(after.quantity.toNumber()).toBe(3);
    expect(await prisma.stockMovement.count()).toBe(0);
  });

  it('lists drafts by cursor [CA-12]', async () => {
    const { token } = await app.signUp();
    const ids = [
      (await create(token)).id,
      (await create(token)).id,
      (await create(token)).id,
    ];

    const first = await list(token, '?limit=2');
    const second = await list(token, `?limit=2&cursor=${first.nextCursor}`);

    expect(
      [...first.intakes, ...second.intakes].map((i) => i.id).sort(),
    ).toEqual(ids.sort());
    expect(second.nextCursor).toBeNull();
    await app.fail(
      app.call('GET', '/api/intakes?status=x', { token }),
      400,
      'Status inválido',
    );
    await app.fail(app.call('GET', '/api/intakes?cursor=x', { token }), 422);
  });

  it('hides drafts from other members of the household [CA-12]', async () => {
    const owner = await app.signUp();
    const member = await app.signUp();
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
        userId: member.user.id,
        role: 'member',
      },
    });
    const { id } = await create(owner.token);
    const token = member.token;

    await app.fail(
      app.call('GET', `/api/intakes/${id}`, { token }),
      404,
      'Entrada não encontrada',
    );
    await app.fail(
      app.call('PATCH', `/api/intakes/${id}`, { token, body: { items } }),
      404,
    );
    await app.fail(
      app.call('POST', `/api/intakes/${id}/cancel`, { token }),
      404,
    );
    await app.fail(app.call('GET', '/api/intakes/nope', { token }), 404);
    expect((await list(token)).intakes).toEqual([]);
  });

  it('edits a draft and lets legacy confirm it [CA-13] [CA-18]', async () => {
    const { token, user } = await app.signUp();
    const other = await app.signUp();
    const foreign = await prisma.product.create({
      data: { userId: other.user.id, name: 'Arroz' },
    });
    const draft = await create(token);
    const path = `/api/intakes/${draft.id}`;
    const edit = (body: object) => app.call('PATCH', path, { token, body });

    await app.fail(
      edit({ items: [{ ...items[0], productId: foreign.id }] }),
      404,
      'Produto não encontrado',
    );
    await app.fail(edit({ items: Array(201).fill(items[0]) }), 422);

    const { intake } = await app.ok(
      edit({
        storeName: 'Feira',
        items: [{ ...draft.items[0], quantity: 4 }],
      }),
      IntakeResponseSchema,
    );
    expect(intake).toMatchObject({
      storeName: 'Feira',
      items: [{ id: draft.items[0]?.id, quantity: 4 }],
    });

    const confirmed = await app.call('POST', `${path}/confirm`, {
      token,
      body: { storeName: intake.storeName, items: intake.items },
    });
    expect(confirmed.status).toBe(200);
    expect(app.upstreamOf(confirmed)).toBe('legacy');
    const product = await prisma.product.findFirstOrThrow({
      where: { userId: user.id },
    });
    expect(product.quantity.toNumber()).toBe(4);

    await app.fail(
      edit({ items }),
      400,
      'Só é possível editar entradas em rascunho',
    );
    const read = await app.ok(
      app.call('GET', path, { token }),
      IntakeResponseSchema,
    );
    expect(read.intake.status).toBe('confirmed');
  });

  it('cancels and clears drafts [CA-14]', async () => {
    const { token } = await app.signUp();
    const { id } = await create(token);
    await create(token);
    await create(token);

    const { intake } = await app.ok(
      app.call('POST', `/api/intakes/${id}/cancel`, { token }),
      IntakeResponseSchema,
    );
    expect(intake.status).toBe('cancelled');
    expect(
      await app.ok(
        app.call('POST', '/api/intakes/clear-drafts', { token }),
        DraftClearResponseSchema,
      ),
    ).toEqual({ cleared: 2 });
  });

  it('rejects more than 200 items [CA-17]', async () => {
    const { token } = await app.signUp();
    await app.fail(
      app.call('POST', '/api/intakes', {
        token,
        body: { items: Array(201).fill(items[0]) },
      }),
      422,
    );
  });

  it('moves the routes out of legacy [CA-18]', async () => {
    const { token } = await app.signUp();
    await app.expectMigrated(
      [
        ['GET', '/api/intakes'],
        ['POST', '/api/intakes'],
        ['POST', '/api/intakes/clear-drafts'],
        ['GET', '/api/intakes/:id'],
        ['PATCH', '/api/intakes/:id'],
        ['POST', '/api/intakes/:id/cancel'],
      ],
      token,
    );
  });
});
