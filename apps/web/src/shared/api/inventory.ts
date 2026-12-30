import {
  DraftClearResponseSchema,
  IntakeConfirmResponseSchema,
  IntakeListResponseSchema,
  IntakeResponseSchema,
  NfCoverageResponseSchema,
  StockOutConfirmResponseSchema,
  StockOutListResponseSchema,
  StockOutResponseSchema,
  type IntakeConfirmRequestSchema,
  type IntakeCreateRequestSchema,
  type IntakeItemInputSchema,
  type IntakeParseNfRequest,
  type IntakeParseTextRequest,
  type IntakeUpdateRequestSchema,
  type StockOutConfirmRequestSchema,
  type StockOutCreateRequestSchema,
  type StockOutItemInputSchema,
  type StockOutParseTextRequest,
  type StockOutUpdateRequestSchema,
} from '@estoque/contracts';
import { api, idempotencyKeys, seg, type Body } from '../api-client';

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
export function confirmIntake(id: string, body: IntakeConfirmBody) {
  const path = `${INTAKES}/${seg(id)}/confirm`;
  return api.post(
    path,
    IntakeConfirmResponseSchema,
    body,
    idempotent(path, body),
  );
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
export function confirmStockOut(id: string, body: StockOutConfirmBody) {
  const path = `${STOCK_OUTS}/${seg(id)}/confirm`;
  return api.post(
    path,
    StockOutConfirmResponseSchema,
    body,
    idempotent(path, body),
  );
}
export const cancelStockOut = (id: string) =>
  api.post(`${STOCK_OUTS}/${seg(id)}/cancel`, StockOutResponseSchema, {});
export const clearStockOutDrafts = () =>
  api.post(`${STOCK_OUTS}/clear-drafts`, DraftClearResponseSchema, {});
