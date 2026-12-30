import {
  DraftClearResponseSchema,
  IntakeConfirmResponseSchema,
  IntakeListResponseSchema,
  IntakeResponseSchema,
  NfCoverageResponseSchema,
  StockOutConfirmRequestSchema,
  StockOutConfirmResponseSchema,
  StockOutCreateRequestSchema,
  StockOutListResponseSchema,
  StockOutResponseSchema,
  type IntakeConfirmRequestSchema,
  type IntakeCreateRequestSchema,
  type IntakeItemInputSchema,
  type IntakeParseNfRequest,
  type IntakeParseTextRequest,
  type IntakeUpdateRequestSchema,
  type StockOut,
  type StockOutItemInputSchema,
  type StockOutParseTextRequest,
  type StockOutUpdateRequestSchema,
} from '@estoque/contracts';
import { connectivity } from '../../platform/network';
import { storage } from '../../platform/storage';
import {
  api,
  ApiError,
  idempotencyKeys,
  isTransientError,
  seg,
  type Body,
} from '../api-client';
import { getStoredUser } from '../api-client/session-store';
import { onSessionCachesCleared } from '../lib/cached-loader';
import { createStockOutQueue, isLocalDraft } from '../offline/stock-out-queue';
import { listProducts, rememberProducts } from './catalog';

const INTAKES = '/api/intakes';
const STOCK_OUTS = '/api/stock-outs';

export interface DraftFilters {
  status?: string;
  limit?: number;
}
export type IntakeItemBody = Body<typeof IntakeItemInputSchema>;
export type IntakeCreateBody = Body<typeof IntakeCreateRequestSchema>;
export type IntakeConfirmBody = Body<typeof IntakeConfirmRequestSchema>;
export type StockOutItemBody = Body<typeof StockOutItemInputSchema>;
export type StockOutCreateBody = Body<typeof StockOutCreateRequestSchema>;
export type StockOutConfirmBody = Body<typeof StockOutConfirmRequestSchema>;

const idempotent = (path: string, body: unknown) => ({
  idempotencyKey: idempotencyKeys.keyFor(path, body),
});

export const intakePreviewPath = (id: string) => `/entrada/${id}/preview`;
export const stockOutPreviewPath = (id: string) => `/baixa/${id}/preview`;

export const listIntakes = ({ status, limit }: DraftFilters = {}) =>
  api.get(INTAKES, IntakeListResponseSchema, { query: { status, limit } });
export const createIntake = (body: IntakeCreateBody) =>
  api.post(INTAKES, IntakeResponseSchema, body);
export const parseIntakeText = (body: IntakeParseTextRequest) =>
  api.post(`${INTAKES}/parse-text`, IntakeResponseSchema, body);
export function parseIntakeImage(file: Blob, filename = 'nota.jpg') {
  const form = new FormData();
  form.append('image', file, (file instanceof File && file.name) || filename);
  return api.post(`${INTAKES}/parse-image`, IntakeResponseSchema, form);
}
export const parseIntakeNfQr = (body: IntakeParseNfRequest) =>
  api.post(`${INTAKES}/parse-nf-qr`, IntakeResponseSchema, body);
export const getIntakeById = (id: string) =>
  api.get(`${INTAKES}/${seg(id)}`, IntakeResponseSchema);
export const updateIntake = (
  id: string,
  body: Body<typeof IntakeUpdateRequestSchema>,
) => api.patch(`${INTAKES}/${seg(id)}`, IntakeResponseSchema, body);
export async function confirmIntake(id: string, body: IntakeConfirmBody) {
  const path = `${INTAKES}/${seg(id)}/confirm`;
  const data = await api.post(
    path,
    IntakeConfirmResponseSchema,
    body,
    idempotent(path, body),
  );
  rememberProducts(data.products);
  return data;
}
export const cancelIntake = (id: string) =>
  api.post(`${INTAKES}/${seg(id)}/cancel`, IntakeResponseSchema, {});
export const clearIntakeDrafts = () =>
  api.post(`${INTAKES}/clear-drafts`, DraftClearResponseSchema, {});
export const getNfCoverage = () =>
  api.get('/api/nf/coverage', NfCoverageResponseSchema);

export const listStockOuts = ({ status, limit }: DraftFilters = {}) =>
  api.get(STOCK_OUTS, StockOutListResponseSchema, { query: { status, limit } });
export const createStockOut = (body: StockOutCreateBody) =>
  api.post(STOCK_OUTS, StockOutResponseSchema, body);
export const parseStockOutText = (body: StockOutParseTextRequest) =>
  api.post(`${STOCK_OUTS}/parse-text`, StockOutResponseSchema, body);
export const getStockOutById = (id: string) =>
  api.get(`${STOCK_OUTS}/${seg(id)}`, StockOutResponseSchema);
export const updateStockOut = (
  id: string,
  body: Body<typeof StockOutUpdateRequestSchema>,
) => api.patch(`${STOCK_OUTS}/${seg(id)}`, StockOutResponseSchema, body);
export const cancelStockOut = (id: string) =>
  api.post(`${STOCK_OUTS}/${seg(id)}/cancel`, StockOutResponseSchema, {});

const confirmPath = (id: string) => `${STOCK_OUTS}/${seg(id)}/confirm`;

async function sendConfirmation(
  id: string,
  body: StockOutConfirmBody,
  idempotencyKey: string,
) {
  const data = await api.post(
    confirmPath(id),
    StockOutConfirmResponseSchema,
    body,
    {
      idempotencyKey,
    },
  );
  rememberProducts(data.products);
  return data;
}

export function confirmStockOut(id: string, body: StockOutConfirmBody) {
  return sendConfirmation(
    id,
    body,
    idempotencyKeys.keyFor(confirmPath(id), body),
  );
}

export const stockOutQueue = createStockOutQueue({
  storage,
  owner: () => getStoredUser()?.id ?? null,
  gateway: {
    create: createStockOut,
    confirm: sendConfirmation,
    get: getStockOutById,
    cancel: cancelStockOut,
  },
});
onSessionCachesCleared(stockOutQueue.clearDrafts);

/** Abre o rascunho no servidor ou, sem conexão, no aparelho. */
export async function openStockOutDraft(
  body: StockOutCreateBody,
): Promise<StockOut> {
  try {
    return (await createStockOut(body)).stockOut;
  } catch (error) {
    if (!isTransientError(error)) throw error;
    return openLocalStockOutDraft(body);
  }
}

export async function openLocalStockOutDraft(
  body: StockOutCreateBody,
): Promise<StockOut> {
  const { products } = await listProducts();
  return stockOutQueue.openDraft(
    StockOutCreateRequestSchema.parse(body),
    products,
  );
}

export async function loadStockOutDraft(id: string): Promise<StockOut> {
  if (isLocalDraft(id)) return stockOutQueue.getDraft(id);
  if (stockOutQueue.hasPending(id)) {
    throw new ApiError('Esta baixa já aguarda sincronização.', 409);
  }
  return (await getStockOutById(id)).stockOut;
}

export async function discardStockOutDraft(id: string) {
  if (isLocalDraft(id)) stockOutQueue.cancelDraft(id);
  else await cancelStockOut(id);
}

/** Confirma agora ou guarda na fila. Devolve `null` quando ficou na fila. */
export async function confirmOrQueueStockOut(
  draft: StockOut,
  body: StockOutConfirmBody,
): Promise<number | null> {
  const parsed = StockOutConfirmRequestSchema.safeParse(body);
  if (isLocalDraft(draft.id)) {
    if (!parsed.success) {
      throw new ApiError('Confira os itens da baixa.', 422);
    }
    const entry = stockOutQueue.enqueue(draft, parsed.data);
    if (!connectivity.isOnline()) return null;
    const find = () => stockOutQueue.list().find((e) => e.id === entry.id);
    await stockOutQueue.sync().catch(() => 0);
    // A rodada em andamento pode ter terminado antes desta baixa.
    if (find()?.rejection === null && connectivity.isOnline()) {
      await stockOutQueue.sync().catch(() => 0);
    }
    const left = find();
    if (left?.rejection) throw new ApiError(left.rejection, 400);
    return left ? null : parsed.data.items.length;
  }
  try {
    return (await confirmStockOut(draft.id, body)).products.length;
  } catch (error) {
    if (!isTransientError(error) || !parsed.success) throw error;
    // A mesma chave impede aplicar de novo se a resposta apenas se perdeu.
    const key = idempotencyKeys.keyFor(confirmPath(draft.id), body);
    stockOutQueue.enqueue(draft, parsed.data, key);
    return null;
  }
}
export const clearStockOutDrafts = () =>
  api.post(`${STOCK_OUTS}/clear-drafts`, DraftClearResponseSchema, {});
