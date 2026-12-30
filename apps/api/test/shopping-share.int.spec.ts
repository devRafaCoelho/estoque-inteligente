import { createHash } from 'node:crypto';
import {
  AccountDeleteResponseSchema,
  SharedShoppingItemResponseSchema,
  SharedShoppingListResponseSchema,
  ShoppingItemAddResponseSchema,
  ShoppingShareCreateResponseSchema,
  ShoppingShareListResponseSchema,
  ShoppingShareRevokeResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser, type StockUser } from './stock-flows.js';

const SHARES = '/api/shopping-lists/shares';
const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

describe('shopping share routes', () => {
  let app: ContractApp;
  const add = (who: StockUser, extra: object = {}) =>
    app.ok(
      who.call('POST', '/api/shopping-lists/items', {
        name: 'Arroz',
        suggestedQty: 2,
        ...extra,
      }),
      ShoppingItemAddResponseSchema,
      201,
    );
  const share = (who: StockUser) =>
    app.ok(who.call('POST', SHARES), ShoppingShareCreateResponseSchema, 201);
  const shares = async (who: StockUser) =>
    (await app.ok(who.call('GET', SHARES), ShoppingShareListResponseSchema))
      .shares;
  const view = (token: string) => app.call('GET', `${SHARES}/public/${token}`);
  const check = (token: string, id: string, body: object) =>
    app.call('PATCH', `${SHARES}/public/${token}/items/${id}`, { body });

  beforeAll(async () => {
    app = await startContractApp();
  });
  afterAll(() => app.close());

  it('creates, lists and revokes links [CA-07]', async () => {
    const owner = await stockUser(app);
    const member = await stockUser(app);
    await owner.household(member);
    expect(await shares(owner)).toEqual([]);
    await app.fail(owner.call('POST', SHARES), 404);
    await add(owner);
    await app.fail(member.call('POST', SHARES), 403);

    const link = await share(owner);
    const days = (Date.parse(link.expiresAt) - Date.now()) / 86_400_000;
    expect(Math.round(days)).toBe(7);
    expect(await shares(owner)).toMatchObject([{ shareId: link.shareId }]);
    await app.ok(view(link.token), SharedShoppingListResponseSchema);

    const path = `${SHARES}/${link.shareId}`;
    await app.fail(member.call('DELETE', path), 403);
    await app.ok(owner.call('DELETE', path), ShoppingShareRevokeResponseSchema);
    await app.fail(owner.call('DELETE', path), 404);
    await app.fail(view(link.token), 404);
    await app.fail(view('abc'), 404, 'Token inválido');
  });

  it('only toggles checked and hides internal data [CA-08]', async () => {
    const me = await stockUser(app);
    const productId = await me.product('Arroz', 3, { avgUnitPrice: 5 });
    const { item, list } = await add(me, { productId });
    await add(me, { name: 'Leite' });
    const { token } = await share(me);

    const shown = await app.ok(view(token), SharedShoppingListResponseSchema);
    expect(shown.list.spendEstimate).toMatchObject({ estimatedTotal: 10 });
    const raw = JSON.stringify(shown);
    for (const secret of [productId, list.id, me.userId]) {
      expect(raw).not.toContain(secret);
    }

    const done = await app.ok(
      check(token, item.id, { checked: true, name: 'Outro' }),
      SharedShoppingItemResponseSchema,
    );
    expect(done.item).toMatchObject({ checked: true, name: 'Arroz' });
    const product = await app
      .get(PrismaService)
      .product.findUniqueOrThrow({ where: { id: productId } });
    expect(product.quantity.toNumber()).toBe(3);

    const foreign = await add(await stockUser(app));
    await app.fail(check(token, foreign.item.id, { checked: true }), 404);
    await app.fail(check(token, item.id, {}), 422);
  });

  it('keeps the token out of the database and logs [CA-09]', async () => {
    const me = await stockUser(app);
    const { item } = await add(me);
    const { token, shareId } = await share(me);
    await app.ok(view(token), SharedShoppingListResponseSchema);
    await app.ok(
      check(token, item.id, { checked: true }),
      SharedShoppingItemResponseSchema,
    );
    const rows = await app.sql(
      'SELECT * FROM shopping_list_shares WHERE id = $1',
      [shareId],
    );
    expect(rows[0]?.token_hash).toBe(hash(token));
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(app.rawLogs.join('')).not.toContain(token);
  });

  it('accepts legacy links and refuses expired or inactive ones', async () => {
    const me = await stockUser(app);
    const { list } = await add(me);
    const token = 'legacy-token-123';
    await app.sql(
      `INSERT INTO shopping_list_shares (list_id, user_id, token_hash, expires_at)
       VALUES ($1, $2, $3, now() + interval '1 day')`,
      [list.id, me.userId, hash(token)],
    );
    await app.ok(view(token), SharedShoppingListResponseSchema);
    await app.sql(
      "UPDATE shopping_lists SET status = 'archived' WHERE id = $1",
      [list.id],
    );
    await app.fail(view(token), 410);
    await app.sql(
      "UPDATE shopping_list_shares SET expires_at = now() - interval '1 day' WHERE list_id = $1",
      [list.id],
    );
    await app.fail(view(token), 404);
  });

  it('drops links when the creator loses access', async () => {
    const owner = await stockUser(app);
    const member = await stockUser(app);
    const householdId = await owner.household(member);
    await add(member);
    const { token } = await share(member);
    await share(owner);
    await app.ok(view(token), SharedShoppingListResponseSchema);

    const prisma = app.get(PrismaService);
    await prisma.householdMember.deleteMany({
      where: { userId: member.userId },
    });
    await app.fail(view(token), 404);
    await prisma.householdMember.create({
      data: { householdId, userId: member.userId, role: 'member' },
    });
    await app.ok(
      member.call('DELETE', '/api/users/me'),
      AccountDeleteResponseSchema,
    );
    await app.fail(view(token), 404);
  });
});
