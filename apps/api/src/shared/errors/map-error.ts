import { STATUS_CODES } from 'node:http';
import { HttpException } from '@nestjs/common';
import type { DomainErrorRegistry } from './domain-error.registry.js';
import type { Problem } from './problem.js';
import { ProblemException } from './problem-exception.js';

// P2002 é o código do Prisma; 23505, o do Postgres.
const UNIQUE_VIOLATION = new Set(['P2002', '23505']);

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null
    ? Reflect.get(value, key)
    : undefined;

function fromHttpException(error: HttpException): Problem {
  const status = error.getStatus();
  if (status === 500) return { status };

  const message = error.message;
  if (/^Cannot [A-Z]+ /.test(message) && status === 404) {
    return { status, detail: 'Rota não encontrada' };
  }
  // Mensagens padrão do framework e do parser de corpo saem em inglês.
  const generated =
    typeof field(error.cause, 'status') === 'number' ||
    message === STATUS_CODES[status] ||
    message === error.constructor.name.replace(/([a-z])([A-Z])/g, '$1 $2');
  return generated ? { status } : { status, detail: message };
}

export function mapError(
  error: unknown,
  registry: DomainErrorRegistry,
): Problem {
  if (error instanceof ProblemException) return error.problem;
  if (error instanceof HttpException) return fromHttpException(error);

  const domain = registry.resolve(error);
  if (domain) return domain;

  const code = field(error, 'code');
  if (typeof code === 'string' && UNIQUE_VIOLATION.has(code)) {
    return { status: 409, detail: 'Registro duplicado' };
  }
  return { status: 500 };
}
