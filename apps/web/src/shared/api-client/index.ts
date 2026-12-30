import type { z, ZodType } from 'zod';

export { api, createApiClient, type RequestOptions } from './client';
export {
  ApiError,
  detailedErrorMessage,
  errorMessage,
  isTransientError,
} from './errors';
export { idempotencyKeys, newId } from './idempotency';

/** Corpo aceito por um schema de requisição, antes dos valores padrão. */
export type Body<S extends ZodType> = z.input<S>;

/** Codifica um segmento de caminho. */
export const seg = (value: string) => encodeURIComponent(value);
