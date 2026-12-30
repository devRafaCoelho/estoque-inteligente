import {
  StockOutConfirmRequestSchema,
  StockOutSchema,
  type Product,
  type StockOut,
  type StockOutConfirmRequest,
  type StockOutCreateRequest,
  type StockOutItem,
} from '@estoque/contracts';
import { z } from 'zod';
import type { KeyValueStorage } from '../../platform/storage';
import { ApiError, detailedErrorMessage } from '../api-client/errors';
import { newId } from '../api-client/idempotency';
import { createListeners, readJson } from './store';

const QUEUE_KEY = 'estoque_offline_queue';
const DRAFTS_KEY = 'estoque_offline_drafts';
const PREFIX = 'local-';
const MAX_DRAFTS = 5;

export const isLocalDraft = (id: string) => id.startsWith(PREFIX);

const EntrySchema = z.object({
  id: z.string(),
  /** Rascunho do servidor, gravado antes da primeira confirmação. */
  serverId: z.string().nullable(),
  idempotencyKey: z.string(),
  body: StockOutConfirmRequestSchema,
  draft: StockOutSchema,
  queuedAt: z.string(),
  /** Motivo da recusa; `null` enquanto aguarda envio. */
  rejection: z.string().nullable(),
});
export type QueuedStockOut = z.infer<typeof EntrySchema>;
const QueueSchema = z.record(z.string(), z.array(EntrySchema));

const DraftSchema = z.object({
  draft: StockOutSchema,
  serverId: z.string().nullable(),
  /** Recusa em revisão, substituída quando o rascunho for confirmado. */
  replaces: z.string().nullable(),
});
type LocalDraft = z.infer<typeof DraftSchema>;
const DraftsSchema = z.object({
  owner: z.string(),
  drafts: z.array(DraftSchema),
});

export interface StockOutGateway {
  create(body: StockOutCreateRequest): Promise<{ stockOut: StockOut }>;
  confirm(
    id: string,
    body: StockOutConfirmRequest,
    idempotencyKey: string,
  ): Promise<unknown>;
  get(id: string): Promise<{ stockOut: StockOut }>;
  cancel(id: string): Promise<unknown>;
}

interface QueueDeps {
  storage: KeyValueStorage;
  owner: () => string | null;
  gateway: StockOutGateway;
  generateId?: () => string;
  now?: () => Date;
}

const EMPTY: readonly QueuedStockOut[] = [];

/** Falhas em que repetir mais tarde pode dar certo. */
export function isRetryable(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.kind !== 'http') return true;
  return error.status >= 500 || [401, 408, 429].includes(error.status);
}

const warningFor = (quantity: number, available: number | null) =>
  available !== null && quantity > available ? 'exceeds_stock' : null;

function toDraftItems(
  body: StockOutConfirmRequest,
  generateId: () => string,
): StockOutItem[] {
  return body.items.map((item, index) => ({
    id: item.id || generateId(),
    productId: item.productId ?? null,
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    confidence: item.confidence ?? null,
    matchedExisting: item.matchedExisting ?? true,
    availableQty: item.availableQty ?? null,
    warning: item.warning ?? null,
    excluded: item.excluded,
    sortOrder: index,
  }));
}

function toCreateRequest(entry: QueuedStockOut): StockOutCreateRequest {
  return {
    source: entry.draft.source === 'nudge' ? 'nudge' : 'manual',
    items: entry.body.items.flatMap((item) =>
      item.productId && !item.excluded
        ? [{ productId: item.productId, quantity: item.quantity }]
        : [],
    ),
  };
}

/** Rascunhos locais e fila de baixas confirmadas à espera de conexão. */
export function createStockOutQueue(deps: QueueDeps) {
  const { storage, gateway } = deps;
  const generateId = deps.generateId ?? newId;
  const now = () => (deps.now?.() ?? new Date()).toISOString();
  const listeners = createListeners();
  let snapshot: {
    raw: string | null;
    owner: string | null;
    value: readonly QueuedStockOut[];
  } = {
    raw: null,
    owner: null,
    value: EMPTY,
  };
  let running: Promise<number> | null = null;

  const all = () => readJson(storage, QUEUE_KEY, QueueSchema) ?? {};

  function change(
    owner: string,
    apply: (entries: QueuedStockOut[]) => QueuedStockOut[],
  ) {
    const queue = all();
    const next = apply(queue[owner] ?? []);
    if (next.length) queue[owner] = next;
    else delete queue[owner];
    if (Object.keys(queue).length) {
      storage.set(QUEUE_KEY, JSON.stringify(queue));
    } else storage.remove(QUEUE_KEY);
    listeners.emit();
  }

  const patch = (owner: string, id: string, values: Partial<QueuedStockOut>) =>
    change(owner, (entries) =>
      entries.map((e) => (e.id === id ? { ...e, ...values } : e)),
    );
  const remove = (owner: string, id: string) =>
    change(owner, (entries) => entries.filter((e) => e.id !== id));

  /** Referência estável enquanto nada muda, como pede `useSyncExternalStore`. */
  function list(): readonly QueuedStockOut[] {
    const owner = deps.owner();
    const raw = storage.get(QUEUE_KEY);
    if (raw !== snapshot.raw || owner !== snapshot.owner) {
      snapshot = {
        raw,
        owner,
        value: (owner && all()[owner]) || EMPTY,
      };
    }
    return snapshot.value;
  }

  function requireOwner() {
    const owner = deps.owner();
    if (!owner) throw new ApiError('Entre novamente para continuar.', 401);
    return owner;
  }

  const draftsOf = (owner: string) => {
    const saved = readJson(storage, DRAFTS_KEY, DraftsSchema);
    return saved?.owner === owner ? saved.drafts : [];
  };
  const saveDrafts = (owner: string, drafts: LocalDraft[]) =>
    storage.set(
      DRAFTS_KEY,
      JSON.stringify({ owner, drafts: drafts.slice(-MAX_DRAFTS) }),
    );
  const findDraft = (owner: string, id: string) =>
    draftsOf(owner).find((d) => d.draft.id === id);

  function saveDraft(owner: string, local: LocalDraft) {
    saveDrafts(owner, [...draftsOf(owner), local]);
    return local.draft;
  }

  function openDraft(
    request: StockOutCreateRequest,
    products: readonly Product[],
  ): StockOut {
    const owner = requireOwner();
    const items = request.items.map((item, index): StockOutItem => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) throw new ApiError('Produto não encontrado.', 404);
      const quantity = item.quantity ?? 1;
      return {
        id: generateId(),
        productId: product.id,
        name: product.name,
        quantity,
        unit: product.unit,
        confidence: null,
        matchedExisting: true,
        availableQty: product.quantity,
        warning: warningFor(quantity, product.quantity),
        excluded: false,
        sortOrder: index,
      };
    });
    const at = now();
    return saveDraft(owner, {
      serverId: null,
      replaces: null,
      draft: {
        id: PREFIX + generateId(),
        source: request.source,
        status: 'draft',
        rawInput: null,
        parser: null,
        errorMessage: null,
        confirmedAt: null,
        createdAt: at,
        updatedAt: at,
        items,
      },
    });
  }

  function getDraft(id: string): StockOut {
    const local = findDraft(requireOwner(), id);
    if (!local) throw new ApiError('Rascunho não encontrado.', 404);
    return local.draft;
  }

  function cancelDraft(id: string) {
    const owner = requireOwner();
    saveDrafts(
      owner,
      draftsOf(owner).filter((d) => d.draft.id !== id),
    );
  }

  /** Guarda uma baixa já confirmada pela pessoa no preview. */
  function enqueue(
    draft: StockOut,
    body: StockOutConfirmRequest,
    idempotencyKey: string = generateId(),
  ): QueuedStockOut {
    const owner = requireOwner();
    const local = isLocalDraft(draft.id);
    const saved = local ? findDraft(owner, draft.id) : undefined;
    if (local && !saved) throw new ApiError('Rascunho não encontrado.', 404);
    const serverId = saved ? saved.serverId : draft.id;
    const entry: QueuedStockOut = {
      id: generateId(),
      serverId,
      idempotencyKey,
      body,
      draft: { ...draft, items: toDraftItems(body, generateId) },
      queuedAt: now(),
      rejection: null,
    };
    change(owner, (entries) => [
      ...entries.filter(
        (e) =>
          e.id !== saved?.replaces && (!serverId || e.serverId !== serverId),
      ),
      entry,
    ]);
    if (local) {
      saveDrafts(
        owner,
        draftsOf(owner).filter((d) => d.draft.id !== draft.id),
      );
    }
    return entry;
  }

  /** Recusa que está em revisão neste rascunho. */
  function reviewedBy(draftId: string) {
    const owner = deps.owner();
    return (owner && findDraft(owner, draftId)?.replaces) || null;
  }

  const hasDraft = (id: string) => {
    const owner = deps.owner();
    return Boolean(owner && findDraft(owner, id));
  };

  const hasPending = (serverId: string) =>
    list().some((e) => e.serverId === serverId && e.rejection === null);

  /** `false` interrompe a rodada e mantém a baixa pendente. */
  async function send(owner: string, entry: QueuedStockOut) {
    let serverId = entry.serverId;
    try {
      if (!serverId) {
        serverId = (await gateway.create(toCreateRequest(entry))).stockOut.id;
        patch(owner, entry.id, { serverId });
        await storage.flush?.();
        if (deps.owner() !== owner) return false;
        if (!all()[owner]?.some((e) => e.id === entry.id)) return false;
      }
      await gateway.confirm(serverId, entry.body, entry.idempotencyKey);
      remove(owner, entry.id);
      return true;
    } catch (error) {
      if (isRetryable(error)) return false;
      if (serverId) {
        try {
          const { stockOut } = await gateway.get(serverId);
          // Cobre a chave vencida depois de uma resposta perdida.
          if (stockOut.status === 'confirmed') {
            remove(owner, entry.id);
            return true;
          }
          if (stockOut.status === 'cancelled') serverId = null;
        } catch (lookup) {
          if (isRetryable(lookup)) return false;
          if (lookup instanceof ApiError && lookup.status === 404) {
            serverId = null;
          }
        }
      }
      patch(owner, entry.id, {
        serverId,
        rejection: detailedErrorMessage(error, 'A baixa foi recusada.'),
      });
      return true;
    }
  }

  async function run(owner: string) {
    let synced = 0;
    const tried = new Set<string>();
    for (;;) {
      if (deps.owner() !== owner) return synced;
      const entry = all()[owner]?.find(
        (e) => e.rejection === null && !tried.has(e.id),
      );
      if (!entry) return synced;
      tried.add(entry.id);
      if (!(await send(owner, entry))) return synced;
      if (!all()[owner]?.some((e) => e.id === entry.id)) synced += 1;
    }
  }

  /** Envia as pendências em ordem e devolve quantas foram aplicadas. */
  function sync(): Promise<number> {
    const owner = deps.owner();
    if (!owner) return Promise.resolve(0);
    running ??= run(owner).finally(() => {
      running = null;
    });
    return running;
  }

  /** Devolve uma recusa ao preview, com o saldo atual. */
  function review(id: string, products: readonly Product[]): StockOut {
    const owner = requireOwner();
    const entry = list().find((e) => e.id === id && e.rejection !== null);
    if (!entry) throw new ApiError('Baixa não encontrada.', 404);
    return saveDraft(owner, {
      serverId: entry.serverId,
      replaces: entry.id,
      draft: {
        ...entry.draft,
        id: PREFIX + generateId(),
        status: 'draft',
        errorMessage: entry.rejection,
        items: entry.draft.items.map((item) => {
          const product = products.find((p) => p.id === item.productId);
          const availableQty = product ? product.quantity : item.availableQty;
          return {
            ...item,
            availableQty,
            warning: warningFor(item.quantity, availableQty),
          };
        }),
      },
    });
  }

  function discard(id: string) {
    const owner = requireOwner();
    const entry = list().find((e) => e.id === id);
    remove(owner, id);
    if (entry?.serverId) gateway.cancel(entry.serverId).catch(() => {});
  }

  const clearDrafts = () => storage.remove(DRAFTS_KEY);

  return {
    list,
    subscribe: listeners.subscribe,
    openDraft,
    getDraft,
    cancelDraft,
    enqueue,
    hasPending,
    hasDraft,
    reviewedBy,
    sync,
    review,
    discard,
    clearDrafts,
  };
}
