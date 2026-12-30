import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  SharedShoppingList,
  ShoppingItem,
  ShoppingList,
  ShoppingSpendEstimate,
} from '@estoque/contracts';
import { platform } from '../../platform';
import { ApiError } from '../../shared/api-client';
import { formatMoney } from '../../shared/lib/money';
import {
  createShoppingListShare,
  getSharedShoppingList,
  listShoppingListShares,
  revokeShoppingListShare,
  updateSharedShoppingListItem,
} from './api/share';
import ShoppingListSpendEstimate from './components/ShoppingListSpendSummary/ShoppingListSpendSummary';
import { createItemCheckSync, withItemChecked } from './lib/shoppingListItems';
import {
  SHARED_LIST_PATH_PREFIX,
  buildSharedListUrl,
  buildWhatsAppShareText,
  buildWhatsAppShareUrl,
  copyTextToClipboard,
} from './lib/shoppingListShare';
import { spendEstimateLabel } from './lib/spendEstimate';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ORIGIN = 'https://app.exemplo.com';

function stubFetch(body: unknown, status = 200) {
  const fetcher = vi.fn<typeof fetch>(
    async () => new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}

const item = (id: string): ShoppingItem => ({
  id,
  productId: null,
  name: `Item ${id}`,
  suggestedQty: 1,
  unit: 'un',
  priority: 'medium',
  origin: 'manual',
  checked: false,
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
});

const list = (): ShoppingList => ({
  id: 'list-1',
  title: 'Lista',
  status: 'active',
  generatedBy: null,
  viewMode: 'paper',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  completedAt: null,
  items: [item('a'), item('b')],
  stats: { total: 2, checked: 0, pending: 2 },
  spendEstimate: null,
});

const sharedEstimate: NonNullable<SharedShoppingList['spendEstimate']> = {
  currency: 'BRL',
  estimatedTotal: 25,
  isPartial: true,
  hasEstimate: true,
};

const ownEstimate: ShoppingSpendEstimate = {
  ...sharedEstimate,
  pricedItemCount: 1,
  unpricedItemCount: 2,
  unpricedItems: [],
};

const sharedList: SharedShoppingList = {
  title: 'Lista',
  items: [],
  stats: { total: 0, checked: 0, pending: 0 },
  spendEstimate: sharedEstimate,
};

describe('shopping list share links', () => {
  it('builds the public URL from origin and token', () => {
    const url = buildSharedListUrl('abc123token', ORIGIN);
    expect(url).toBe(`${ORIGIN}/lista-compartilhada/abc123token`);
    expect(url.startsWith(ORIGIN + SHARED_LIST_PATH_PREFIX)).toBe(true);
  });

  it('normalizes a trailing slash in the origin', () => {
    expect(buildSharedListUrl('tok', `${ORIGIN}/`)).toBe(
      `${ORIGIN}/lista-compartilhada/tok`,
    );
  });

  it('encodes special characters in the token', () => {
    expect(buildSharedListUrl('a/b+c', ORIGIN)).toBe(
      `${ORIGIN}/lista-compartilhada/a%2Fb%2Bc`,
    );
  });

  it('builds the WhatsApp message', () => {
    const shareUrl = `${ORIGIN}/lista-compartilhada/tok123`;
    const text = buildWhatsAppShareText(shareUrl);
    expect(text).toMatch(/lista de compras/i);
    expect(text).toContain(shareUrl);
    expect(text).toBe(`Olá! Segue minha lista de compras:\n${shareUrl}`);
  });

  it('builds the WhatsApp URL with the encoded message', () => {
    const shareUrl = `${ORIGIN}/lista-compartilhada/tok123`;
    const wa = buildWhatsAppShareUrl(shareUrl);
    expect(wa.startsWith('https://wa.me/?text=')).toBe(true);
    const decoded = decodeURIComponent(wa.replace('https://wa.me/?text=', ''));
    expect(decoded).toBe(buildWhatsAppShareText(shareUrl));
    expect(decoded).toContain(shareUrl);
  });

  it('uses the platform share service for origin and copy', async () => {
    vi.spyOn(platform.share, 'publicOrigin').mockReturnValue(ORIGIN);
    const copy = vi.spyOn(platform.share, 'copy').mockResolvedValue();
    expect(buildSharedListUrl('tok')).toBe(`${ORIGIN}/lista-compartilhada/tok`);
    await copyTextToClipboard('link');
    expect(copy).toHaveBeenCalledExactlyOnceWith('link');
  });
});

describe('shopping list share api', () => {
  const base = '/api/shopping-lists/shares';

  it.each([
    {
      name: 'create',
      call: () => createShoppingListShare(),
      method: 'POST',
      path: base,
      body: { shareId: 's', token: 't', expiresAt: 'e', listId: 'l' },
    },
    {
      name: 'list',
      call: () => listShoppingListShares(),
      method: 'GET',
      path: base,
      body: { shares: [] },
    },
    {
      name: 'revoke',
      call: () => revokeShoppingListShare('s'),
      method: 'DELETE',
      path: `${base}/s`,
      body: { revoked: true, shareId: 's' },
    },
    {
      name: 'read shared',
      call: () => getSharedShoppingList('a/b'),
      method: 'GET',
      path: `${base}/public/a%2Fb`,
      body: { list: sharedList },
    },
    {
      name: 'check shared',
      call: () => updateSharedShoppingListItem('t', 'i', true),
      method: 'PATCH',
      path: `${base}/public/t/items/i`,
      body: { list: sharedList, item: null },
    },
  ])('calls the $name endpoint', async ({ call, method, path, body }) => {
    const fetcher = stubFetch(body);
    await expect(call()).resolves.toEqual(body);
    const [url, init] = fetcher.mock.calls[0];
    expect(String(url).endsWith(path)).toBe(true);
    expect(init?.method).toBe(method);
  });
});

describe('spend estimate label', () => {
  const total = formatMoney(25);

  it('shows only "parcial" when the count is missing [CA-04]', () => {
    expect(spendEstimateLabel(sharedEstimate)).toBe(
      `Estimativa: ${total} · parcial`,
    );
    const html = renderToStaticMarkup(
      createElement(ShoppingListSpendEstimate, {
        spendEstimate: sharedEstimate,
      }),
    );
    expect(html).toContain('parcial');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('sem preço');
  });

  it('keeps the unpriced count on the own list [CA-04]', () => {
    expect(spendEstimateLabel(ownEstimate)).toBe(
      `Estimativa: ${total} · parcial (2 sem preço)`,
    );
  });

  it('shows the plain total for a complete estimate', () => {
    expect(spendEstimateLabel({ ...ownEstimate, isPartial: false })).toBe(
      `Estimativa: ${total}`,
    );
  });
});

type Save = (id: string, body: { checked: boolean }) => Promise<unknown>;

function setupSync(save?: Save) {
  const state = { list: list() };
  const onError = vi.fn();
  const toggle = createItemCheckSync({
    apply: (id, checked) => {
      state.list = withItemChecked(state.list, id, checked);
    },
    onError,
    save,
  });
  return { state, onError, toggle };
}

function deferredSaves() {
  const calls: { resolve: () => void; reject: (error: unknown) => void }[] = [];
  const save = vi.fn<Save>(
    () =>
      new Promise<void>((resolve, reject) => {
        calls.push({ resolve, reject });
      }),
  );
  return { save, calls };
}

describe('item check sync', () => {
  it('saves the check through the shopping API [CA-04]', async () => {
    const fetcher = stubFetch({ item: { ...item('a'), checked: true } });
    const { state, onError, toggle } = setupSync();

    await toggle(state.list.items[0]);

    const [url, init] = fetcher.mock.calls[0];
    expect(String(url).endsWith('/api/shopping-lists/items/a')).toBe(true);
    expect(init?.method).toBe('PATCH');
    expect(init?.body).toBe(JSON.stringify({ checked: true }));
    expect(state.list.items[0].checked).toBe(true);
    expect(onError).not.toHaveBeenCalled();
  });

  it('applies the check and stats before the save ends [CA-04]', async () => {
    const { save, calls } = deferredSaves();
    const { state, toggle } = setupSync(save);

    const done = toggle(state.list.items[0]);

    expect(state.list.items[0].checked).toBe(true);
    expect(state.list.stats).toEqual({ total: 2, checked: 1, pending: 1 });
    expect(save).toHaveBeenCalledExactlyOnceWith('a', { checked: true });
    calls[0].resolve();
    await done;
    expect(state.list.stats).toEqual({ total: 2, checked: 1, pending: 1 });
  });

  it('reverts only the failed item and reports the error [CA-04]', async () => {
    const { save, calls } = deferredSaves();
    const { state, onError, toggle } = setupSync(save);
    const failure = new ApiError('Falhou', 500);

    const first = toggle(state.list.items[0]);
    const second = toggle(state.list.items[1]);
    calls[1].resolve();
    calls[0].reject(failure);
    await Promise.all([first, second]);

    expect(state.list.items.map((row) => row.checked)).toEqual([false, true]);
    expect(state.list.stats).toEqual({ total: 2, checked: 1, pending: 1 });
    expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
  });

  it('serializes repeated toggles of the same item [CA-04]', async () => {
    const { save, calls } = deferredSaves();
    const { state, onError, toggle } = setupSync(save);

    const done = toggle(state.list.items[0]);
    await toggle(state.list.items[0]);
    expect(state.list.items[0].checked).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);

    calls[0].resolve();
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    expect(save).toHaveBeenLastCalledWith('a', { checked: false });
    calls[1].reject(new Error('x'));
    await done;

    expect(state.list.items[0].checked).toBe(true);
    expect(state.list.stats).toEqual({ total: 2, checked: 1, pending: 1 });
    expect(onError).toHaveBeenCalledOnce();
  });
});
