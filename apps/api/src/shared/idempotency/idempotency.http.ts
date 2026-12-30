import { IdempotencyKeySchema } from '@estoque/contracts';
import {
  applyDecorators,
  createParamDecorator,
  type ExecutionContext,
} from '@nestjs/common';
import { ApiHeader } from '@nestjs/swagger';
import { toValidationException } from '../validation/validation.module.js';
import type { IdempotentResult } from './idempotency.store.js';
import type { IdempotentRequest } from './request-hash.js';

export const IDEMPOTENCY_KEY_HEADER = 'Idempotency-Key';
export const REPLAYED_HEADER = 'Idempotent-Replayed';

interface HttpRequest {
  method: string;
  path: string;
  headers: Record<string, string | string[] | undefined>;
}
interface HttpResponse {
  setHeader(name: string, value: string): unknown;
}

export interface HttpIdempotency {
  claim(body: unknown): IdempotentRequest & { readonly key: string };
  send<T>(result: IdempotentResult<T>): T;
}

export function readIdempotencyKey(
  value: string | string[] | undefined,
): string {
  if (value === undefined) {
    throw toValidationException([
      {
        message: 'Informe o header Idempotency-Key',
        path: [IDEMPOTENCY_KEY_HEADER],
      },
    ]);
  }
  const parsed = IdempotencyKeySchema.safeParse(value);
  if (parsed.success) return parsed.data;
  throw toValidationException(
    parsed.error.issues.map((issue) => ({
      message: issue.message,
      path: [IDEMPOTENCY_KEY_HEADER],
    })),
  );
}

/** Documenta o header obrigatório no OpenAPI (ADR-0032). */
export const RequiresIdempotencyKey = () =>
  applyDecorators(
    ApiHeader({
      name: IDEMPOTENCY_KEY_HEADER,
      required: true,
      description: `Repetir a requisição com a mesma chave em até 24 h devolve a resposta original com ${REPLAYED_HEADER}: true.`,
      schema: { type: 'string', minLength: 1, maxLength: 255 },
    }),
  );

export const Idempotency = createParamDecorator(
  (_data: unknown, context: ExecutionContext): HttpIdempotency => {
    const http = context.switchToHttp();
    const req = http.getRequest<HttpRequest>();
    const res = http.getResponse<HttpResponse>();
    const key = readIdempotencyKey(req.headers['idempotency-key']);
    return {
      claim: (body) => ({
        key,
        method: req.method,
        path: req.path.toLowerCase(),
        body,
      }),
      send: ({ body, replayed }) => {
        if (replayed) res.setHeader(REPLAYED_HEADER, 'true');
        return body;
      },
    };
  },
);
