import {
  FieldErrorSchema,
  ProblemExtensionsSchema,
  type FieldError,
  type ProblemExtensions,
} from '@estoque/contracts';
import { z } from 'zod';

// Tolerante: proxies e versões anteriores da API podem omitir campos.
const ErrorBodySchema = z.object({
  type: z.string().optional().catch(undefined),
  title: z.string().optional().catch(undefined),
  detail: z.string().optional().catch(undefined),
  errors: z.array(FieldErrorSchema).optional().catch(undefined),
  error: z.string().optional().catch(undefined),
  details: z.unknown().optional(),
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function readExtensions(body: Record<string, unknown>): ProblemExtensions {
  const source = isRecord(body.details) ? { ...body.details, ...body } : body;
  const result: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(ProblemExtensionsSchema.shape)) {
    const parsed = schema.safeParse(source[key]);
    if (parsed.success && parsed.data !== undefined) result[key] = parsed.data;
  }
  return ProblemExtensionsSchema.parse(result);
}

export interface ApiErrorInfo {
  type?: string;
  title?: string;
  errors?: FieldError[];
  extensions?: ProblemExtensions;
  requestId?: string;
  /** `network`: sem resposta. `contract`: resposta fora do contrato. */
  kind?: 'http' | 'network' | 'contract';
}

export class ApiError extends Error {
  readonly type?: string;
  readonly title?: string;
  readonly errors: FieldError[];
  readonly extensions: ProblemExtensions;
  readonly requestId?: string;
  readonly kind: 'http' | 'network' | 'contract';

  constructor(
    message: string,
    readonly status: number,
    info: ApiErrorInfo = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.type = info.type;
    this.title = info.title;
    this.errors = info.errors ?? [];
    this.extensions = info.extensions ?? {};
    this.requestId = info.requestId;
    this.kind = info.kind ?? 'http';
  }

  static fromResponse(
    status: number,
    body: unknown,
    requestId?: string,
  ): ApiError {
    const record = isRecord(body) ? body : {};
    const parsed = ErrorBodySchema.parse(record);
    const message =
      parsed.detail ||
      parsed.error ||
      parsed.title ||
      `Erro na requisição (${status})`;
    return new ApiError(message, status, {
      type: parsed.type,
      title: parsed.title,
      errors: parsed.errors,
      extensions: readExtensions(record),
      requestId,
    });
  }
}

/** Mensagem para a pessoa: `detail` do RFC 9457 ou o texto da tela. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.message ? error.message : fallback;
}

/** Como `errorMessage`, mas prefere as mensagens dos campos inválidos. */
export function detailedErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError && error.errors.length) {
    const messages = [...new Set(error.errors.map((e) => e.message))];
    return messages.slice(0, 3).join(' · ');
  }
  return errorMessage(error, fallback);
}

export function isTransientError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.kind === 'network' || [502, 503, 504].includes(error.status))
  );
}
