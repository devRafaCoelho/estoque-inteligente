import type { DomainErrorRegistry } from '../../../../../shared/errors/domain-error.registry.js';
import type { Problem } from '../../../../../shared/errors/problem.js';
import {
  IntakeNotDraftError,
  IntakeNotFoundError,
  InventoryError,
  InvalidCursorError,
  InvalidDraftStatusError,
  StockProductNotFoundError,
} from '../../../domain/errors.js';

export function toProblem(error: InventoryError): Problem {
  const detail = error.message;
  if (
    error instanceof IntakeNotFoundError ||
    error instanceof StockProductNotFoundError
  ) {
    return { status: 404, detail };
  }
  if (
    error instanceof IntakeNotDraftError ||
    error instanceof InvalidDraftStatusError
  ) {
    return { status: 400, detail };
  }
  if (error instanceof InvalidCursorError) {
    return {
      status: 422,
      detail,
      errors: [{ field: 'cursor', message: detail }],
    };
  }
  return { status: 422, detail };
}

export function registerInventoryErrors(registry: DomainErrorRegistry): void {
  registry.register(InventoryError, toProblem);
}
