import {
  StockOutConfirmRequestSchema,
  type Product,
  type StockOut,
  type StockOutConfirmRequest,
} from '@estoque/contracts';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createConnectivity } from '../../platform/network';
import { createMemoryStorage } from '../../platform/storage';
import { filterProducts } from '../api/catalog';
import { createApiClient } from '../api-client/client';
import { ApiError } from '../api-client/errors';
import { createReadCache } from './read-cache';
import { createStockOutQueue, type StockOutGateway } from './stock-out-queue';

const offline = () => new ApiError('Sem conexão', 0, { kind: 'network' });
const Schema = z.object({ value: z.number() });

const product: Product = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Leite',
  category: 'other',
  quantity: 5,
  unit: 'un',
  minQuantity: 1,
  stockStatus: 'ok',
  avgUnitPrice: null,
  lastPurchasedAt: null,
  lastConsumedAt: null,
  avgWeeklyUsage: null,
  repurchaseDays: null,
  active: true,
};

describe('connectivity', () => {
  it('publishes changes from the system and from requests [CA-02]', () => {
    let system: (online: boolean) => void = () => {};
    const connectivity = createConnectivity({
      initiallyOnline: true,
      listen: (handler) => (system = handler),
    });
    const listener = vi.fn();
    connectivity.subscribe(listener);
    system(false);
    system(false);
    expect(connectivity.isOnline()).toBe(false);
    connectivity.report(true);
    expect(connectivity.isOnline()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('is fed by the API client [CA-02]', async () => {
    const onReachable = vi.fn();
    const fetcher = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(new Response('{}', { status: 503 }))
      .mockResolvedValueOnce(
        new Response('{"code":"nf_unavailable"}', { status: 502 }),
      )
      .mockResolvedValueOnce(new Response('{"value":1}'));
    const client = createApiClient({
      baseUrl: '',
      fetcher,
      token: () => null,
      onUnauthorized: () => {},
      report: () => {},
      onReachable,
    });
    for (let i = 0; i < 4; i++) {
      await client.get('/x', Schema).catch(() => {});
    }
    expect(onReachable.mock.calls.flat()).toEqual([false, false, true, true]);
  });
});

describe('read cache', () => {
  const fail = () => Promise.reject(offline());
  function setup() {
    const session = { owner: 'ana' as string | null };
    const storage = createMemoryStorage();
    const cache = createReadCache({ storage, owner: () => session.owner });
    return { cache, session, storage };
  }

  it('falls back to the last copy when offline [CA-01]', async () => {
    const { cache } = setup();
    await cache.through('k', Schema, async () => ({ value: 1 }));
    await expect(cache.through('k', Schema, fail)).resolves.toEqual({
      value: 1,
    });
  });

  it('does not hide client errors [CA-01]', async () => {
    const { cache } = setup();
    cache.write('k', { value: 1 });
    await expect(
      cache.through('k', Schema, () =>
        Promise.reject(new ApiError('Não', 404)),
      ),
    ).rejects.toThrow('Não');
  });

  it('keeps copies private and drops them on clear [CA-01]', async () => {
    const { cache, session } = setup();
    cache.write('k', { value: 1 });
    session.owner = 'bia';
    await expect(cache.through('k', Schema, fail)).rejects.toThrow();
    session.owner = 'ana';
    const late = cache.through('k', Schema, async () => ({ value: 2 }));
    cache.clear();
    await late;
    expect(cache.read('k', Schema)).toBeNull();
  });

  it('ignores copies outside the contract [CA-01]', () => {
    const { cache } = setup();
    cache.write('k', { value: 'x' });
    expect(cache.read('k', Schema)).toBeNull();
  });

  it('filters cached products like the API [CA-01]', () => {
    const out = {
      ...product,
      id: '2',
      name: 'Arroz',
      stockStatus: 'out' as const,
    };
    expect(filterProducts([product, out], { status: 'out' })).toEqual([out]);
    expect(filterProducts([product, out], { search: 'lei' })).toEqual([
      product,
    ]);
  });
});

/** Servidor em memória com a mesma semântica de idempotência da API. */
function fakeServer() {
  const drafts = new Map<string, StockOut>();
  const keys = new Map<string, string>();
  const state = {
    balance: 5,
    applied: 0,
    loseResponse: false,
    down: false,
    calls: [] as { id: string; key: string; body: string }[],
  };
  const reach = () => {
    if (state.down) throw offline();
  };
  const gateway: StockOutGateway = {
    async create() {
      reach();
      const stockOut: StockOut = {
        id: `server-${drafts.size + 1}`,
        source: 'manual',
        status: 'draft',
        rawInput: null,
        parser: null,
        errorMessage: null,
        confirmedAt: null,
        createdAt: '',
        updatedAt: '',
        items: [],
      };
      drafts.set(stockOut.id, stockOut);
      return { stockOut };
    },
    async confirm(id, body: StockOutConfirmRequest, key) {
      reach();
      state.calls.push({ id, key, body: JSON.stringify(body) });
      if (keys.get(key) === id) return;
      const draft = drafts.get(id)!;
      if (draft.status !== 'draft') throw new ApiError('Já confirmada', 400);
      const total = body.items.reduce((sum, i) => sum + i.quantity, 0);
      if (total > state.balance) throw new ApiError('Saldo insuficiente', 400);
      state.balance -= total;
      state.applied += 1;
      keys.set(key, id);
      drafts.set(id, { ...draft, status: 'confirmed' });
      if (state.loseResponse) {
        state.loseResponse = false;
        throw offline();
      }
    },
    async get(id) {
      reach();
      return { stockOut: drafts.get(id)! };
    },
    async cancel(id) {
      const draft = drafts.get(id)!;
      if (draft.status === 'draft') {
        drafts.set(id, { ...draft, status: 'cancelled' });
      }
    },
  };
  return { gateway, state, drafts, keys };
}

const bodyFor = (quantity: number) =>
  StockOutConfirmRequestSchema.parse({
    items: [{ productId: product.id, name: 'Leite', quantity, unit: 'un' }],
  });

function setupQueue() {
  const server = fakeServer();
  const storage = createMemoryStorage();
  const session = { owner: 'ana' as string | null };
  const build = () =>
    createStockOutQueue({
      storage,
      owner: () => session.owner,
      gateway: server.gateway,
    });
  const queue = build();
  const open = () =>
    queue.openDraft({ source: 'manual', items: [{ productId: product.id }] }, [
      product,
    ]);
  return { ...server, session, queue, build, open };
}

describe('stock-out queue', () => {
  it('queues a local draft only after confirmation [CA-03]', () => {
    const { queue, open } = setupQueue();
    const draft = open();
    expect(queue.getDraft(draft.id).items[0]).toMatchObject({
      name: 'Leite',
      availableQty: 5,
    });
    expect(queue.list()).toHaveLength(0);
    queue.enqueue(draft, bodyFor(2));
    expect(queue.list()).toHaveLength(1);
    expect(() => queue.enqueue(draft, bodyFor(2))).toThrow();
  });

  it('flags quantities above the cached balance [CA-03]', () => {
    const { queue } = setupQueue();
    const draft = queue.openDraft(
      { source: 'manual', items: [{ productId: product.id, quantity: 9 }] },
      [product],
    );
    expect(draft.items[0]?.warning).toBe('exceeds_stock');
  });

  it('retries a lost confirmation with the same draft, body and key [CA-04]', async () => {
    const { queue, build, open, state, drafts } = setupQueue();
    queue.enqueue(open(), bodyFor(2));
    state.loseResponse = true;
    expect(await queue.sync()).toBe(0);
    expect(queue.list()).toHaveLength(1);

    const reopened = build();
    expect(await reopened.sync()).toBe(1);
    expect(state.calls[1]).toEqual(state.calls[0]);
    expect(drafts.size).toBe(1);
    expect(state.applied).toBe(1);
    expect(reopened.list()).toHaveLength(0);
  });

  it('treats an already confirmed draft as synced after the key expires [CA-04]', async () => {
    const { queue, open, state, keys } = setupQueue();
    queue.enqueue(open(), bodyFor(2));
    state.loseResponse = true;
    await queue.sync();
    keys.clear();
    expect(await queue.sync()).toBe(1);
    expect(state.applied).toBe(1);
  });

  it('runs one sync at a time and waits while offline [CA-04]', async () => {
    const { queue, open, state } = setupQueue();
    queue.enqueue(open(), bodyFor(1));
    state.down = true;
    expect(await queue.sync()).toBe(0);
    state.down = false;
    await Promise.all([queue.sync(), queue.sync()]);
    expect(state.calls).toHaveLength(1);
  });

  it('keeps the original key of an online confirmation [CA-04]', async () => {
    const { queue, gateway, state } = setupQueue();
    const { stockOut } = await gateway.create({
      source: 'manual',
      items: [{ productId: product.id }],
    });
    queue.enqueue(stockOut, bodyFor(1), 'original');
    expect(queue.hasPending(stockOut.id)).toBe(true);
    await queue.sync();
    expect(state.calls[0]?.key).toBe('original');
  });

  it('only syncs for the owner [CA-04]', async () => {
    const { queue, open, session, state } = setupQueue();
    queue.enqueue(open(), bodyFor(1));
    session.owner = 'bia';
    expect(queue.list()).toHaveLength(0);
    expect(await queue.sync()).toBe(0);
    session.owner = 'ana';
    expect(await queue.sync()).toBe(1);
    expect(state.applied).toBe(1);
  });

  it('lets a rejected entry be reviewed on the same server draft [CA-05]', async () => {
    const { queue, open, state, drafts } = setupQueue();
    state.balance = 2;
    queue.enqueue(open(), bodyFor(4));
    queue.enqueue(open(), bodyFor(1));
    expect(await queue.sync()).toBe(1);
    const [entry] = queue.list();
    expect(entry?.rejection).toBe('Saldo insuficiente');

    const draft = queue.review(entry!.id, [{ ...product, quantity: 1 }]);
    expect(draft.items[0]?.warning).toBe('exceeds_stock');
    expect(queue.list()).toHaveLength(1);

    const next = queue.enqueue(draft, bodyFor(1));
    expect(next.serverId).toBe(entry!.serverId);
    expect(next.idempotencyKey).not.toBe(entry!.idempotencyKey);
    expect(await queue.sync()).toBe(1);
    expect(drafts.size).toBe(2);
  });

  it('discards an entry and cancels its server draft [CA-05]', async () => {
    const { queue, open, drafts } = setupQueue();
    const { id } = queue.enqueue(open(), bodyFor(9));
    await queue.sync();
    queue.discard(id);
    expect(queue.list()).toHaveLength(0);
    expect(drafts.get('server-1')?.status).toBe('cancelled');
  });
});
