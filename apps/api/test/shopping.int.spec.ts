import {
  ShoppingItemAddResponseSchema,
  ShoppingItemDeleteResponseSchema,
  ShoppingItemResponseSchema,
  ShoppingListResponseSchema,
  ShoppingSuggestionsResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser, type StockUser } from './stock-flows.js';

const BASE = '/api/shopping-lists';

describe('shopping routes', () => {
  let app: ContractApp;
  const list = async (who: StockUser) =>
    (
      await app.ok(
        who.call('GET', `${BASE}/active`),
        ShoppingListResponseSchema,
      )
    ).list;
  const names = async (who: StockUser) =>
    (await list(who)).items.map((i) => i.name).sort();
  const add = (who: StockUser, body: object) =>
    app.ok(
      who.call('POST', `${BASE}/items`, body),
      ShoppingItemAddResponseSchema,
      201,
    );
  const generate = async (who: StockUser) =>
    (
      await app.ok(
        who.call('POST', `${BASE}/generate`, { mode: 'rules' }),
        ShoppingListResponseSchema,
      )
    ).list;

  beforeAll(async () => {
    app = await startContractApp();
  });
  afterAll(() => app.close());

  it('creates one empty list [CA-01]', async () => {
    const me = await stockUser(app);
    const [a, b] = await Promise.all([list(me), list(me)]);
    expect(a.id).toBe(b.id);
    expect(a).toMatchObject({ items: [], stats: { total: 0 } });
  });

  it('previews and generates suggestions [CA-02]', async () => {
    const me = await stockUser(app);
    await me.product('Arroz', 0, { minQuantity: 2 });
    await me.product('Leite', 1, { minQuantity: 4 });
    await me.product('Sal', 9, { minQuantity: 1 });
    await add(me, { name: 'Pilha', suggestedQty: 2 });

    const { preview } = await app.ok(
      me.call('GET', `${BASE}/suggestions-preview?mode=rules`),
      ShoppingSuggestionsResponseSchema,
    );
    expect(preview).toMatchObject({ newCount: 2, pendingNames: ['Pilha'] });
    expect(await names(me)).toEqual(['Pilha']);
    await app.fail(me.call('GET', `${BASE}/suggestions-preview?mode=ai`), 400);

    await generate(me);
    const generated = await generate(me);
    expect(generated.generatedBy).toBe('rules');
    expect(generated.items).toMatchObject([
      { name: 'Arroz', suggestedQty: 2, origin: 'out_of_stock' },
      { name: 'Leite', suggestedQty: 3, origin: 'low_stock' },
      { name: 'Pilha', origin: 'manual' },
    ]);
  });

  it('adds, edits, removes and clears items [CA-03, CA-13]', async () => {
    const me = await stockUser(app);
    const first = await add(me, { text: '2kg arroz' });
    const second = await add(me, { text: '2kg arroz' });
    expect(second).toMatchObject({ createdCount: 0, updatedCount: 1 });
    expect(second.list.items).toMatchObject([{ suggestedQty: 4, unit: 'kg' }]);

    const path = `${BASE}/items/${first.item.id}`;
    const { item } = await app.ok(
      me.call('PATCH', path, { name: 'Arroz integral', checked: true }),
      ShoppingItemResponseSchema,
    );
    expect(item).toMatchObject({ name: 'Arroz integral', checked: true });
    await app.fail(me.call('PATCH', path, {}), 422);
    await app.ok(me.call('DELETE', path), ShoppingItemDeleteResponseSchema);
    await app.fail(me.call('DELETE', path), 404, 'Item não encontrado');

    await Promise.all(
      [1, 2, 3].map(() => add(me, { name: 'Café', suggestedQty: 1 })),
    );
    expect((await list(me)).items).toMatchObject([{ suggestedQty: 3 }]);
    const cleared = await app.ok(
      me.call('DELETE', `${BASE}/items`),
      ShoppingListResponseSchema,
    );
    expect(cleared.list.items).toEqual([]);
  });

  it('refuses products of another account [CA-04]', async () => {
    const me = await stockUser(app);
    const productId = await (await stockUser(app)).product('Arroz', 1);
    await app.fail(
      me.call('POST', `${BASE}/items`, { name: 'Arroz', productId }),
      404,
    );
    const { item } = await add(me, { name: 'Arroz', suggestedQty: 1 });
    await app.fail(
      me.call('PATCH', `${BASE}/items/${item.id}`, { productId }),
      404,
    );
  });

  it('remembers the view mode [CA-05]', async () => {
    const me = await stockUser(app);
    expect((await list(me)).viewMode).toBe('paper');
    await app.ok(
      me.call('PATCH', `${BASE}/view-mode`, { viewMode: 'list' }),
      ShoppingListResponseSchema,
    );
    expect((await list(me)).viewMode).toBe('list');
  });

  it('estimates spending [CA-06]', async () => {
    const me = await stockUser(app);
    await me.product('Arroz', 5, { avgUnitPrice: 7.5 });
    await add(me, { name: 'arroz', suggestedQty: 2 });
    await add(me, { name: 'Pilha', suggestedQty: 1 });
    expect((await list(me)).spendEstimate).toMatchObject({
      estimatedTotal: 15,
      isPartial: true,
      unpricedItems: [{ name: 'Pilha' }],
    });
  });

  it('drops purchased items [CA-10]', async () => {
    const me = await stockUser(app);
    await add(me, { name: 'Arroz', suggestedQty: 1 });
    await add(me, { name: 'Feijão', suggestedQty: 1 });
    await me.intake([
      { name: 'Arroz', quantity: 1 },
      { name: 'Leite', quantity: 1 },
    ]);
    await new Promise((r) => setTimeout(r, 5));
    await add(me, { name: 'Leite', suggestedQty: 1 });
    await app.deliver();
    expect(await names(me)).toEqual(['Feijão', 'Leite']);
  });

  it('restocks only generated lists [CA-11]', async () => {
    const me = await stockUser(app);
    const other = await stockUser(app);
    const mine = await me.product('Arroz', 3, { minQuantity: 2 });
    const theirs = await other.product('Arroz', 3);
    await generate(me);
    await list(other);

    await me.consume(mine, 2);
    await other.markOut(theirs);
    await app.deliver();
    expect((await list(me)).items).toMatchObject([{ origin: 'low_stock' }]);
    expect((await list(other)).items).toEqual([]);

    await me.stockOut(mine, 1);
    await app.deliver();
    expect((await list(me)).items).toMatchObject([
      { origin: 'out_of_stock', suggestedQty: 2 },
    ]);
  });

  it('ignores events of a household the user left', async () => {
    const owner = await stockUser(app);
    const member = await stockUser(app);
    await owner.household(member);
    await add(owner, { name: 'Arroz', suggestedQty: 1 });
    await member.intake([{ name: 'Arroz', quantity: 1 }]);
    await app.sql('DELETE FROM household_members WHERE user_id = $1', [
      member.userId,
    ]);
    await add(member, { name: 'Arroz', suggestedQty: 1 });
    await app.sql(
      "UPDATE shopping_list_items SET created_at = now() - interval '1 hour'",
    );
    await app.deliver();
    expect(await names(member)).toEqual(['Arroz']);
  });

  it('proposes suggestions through the assistant [CA-15]', async () => {
    const me = await stockUser(app);
    await me.product('Arroz', 0);
    const res = await me.call('POST', '/api/chat/messages', {
      message: 'o que eu preciso comprar',
    });
    expect(res.status).toBeLessThan(300);
    const { reply } = (await res.json()) as {
      reply: { content: string; payload: object };
    };
    expect(reply.payload).toMatchObject({
      type: 'shopping_list_proposal',
      itemNames: ['Arroz'],
    });
  });

  it('requires auth and left the legacy app [CA-16]', async () => {
    const me = await stockUser(app);
    await app.fail(app.call('GET', `${BASE}/active`), 401);
    const routes: [string, string][] = [
      ['GET', 'active'],
      ['GET', 'suggestions-preview'],
      ['POST', 'generate'],
      ['PATCH', 'view-mode'],
      ['POST', 'items'],
      ['PATCH', 'items/:id'],
      ['DELETE', 'items'],
      ['DELETE', 'items/:id'],
      ['GET', 'shares'],
      ['POST', 'shares'],
      ['DELETE', 'shares/:shareId'],
      ['GET', 'shares/public/:token'],
      ['PATCH', 'shares/public/:token/items/:itemId'],
    ];
    await app.expectMigrated(
      routes.map(([m, r]) => [m, `${BASE}/${r}`]),
      me.token,
    );
  });
});
