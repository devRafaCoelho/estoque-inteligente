import type { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';

type Kind = 'bad-request' | 'not-found' | 'conflict' | 'invalid';

const STATUS: Record<Kind, number> = {
  'bad-request': 400,
  'not-found': 404,
  conflict: 409,
  invalid: 422,
};

interface FieldIssue {
  field: string;
  message: string;
}

/** Erro de negócio do módulo. A mensagem é exibida ao usuário. */
export class CatalogError extends Error {
  constructor(
    readonly kind: Kind,
    message: string,
    readonly issues?: FieldIssue[],
  ) {
    super(message);
    this.name = 'CatalogError';
  }
}

export const productNotFound = () =>
  new CatalogError('not-found', 'Produto não encontrado');
export const productNameTaken = () =>
  new CatalogError('conflict', 'Já existe um produto com esse nome');
export const invalidCursor = () =>
  new CatalogError('invalid', 'Cursor inválido', [
    { field: 'cursor', message: 'Cursor inválido' },
  ]);
export const aliasNotFound = () =>
  new CatalogError('not-found', 'Apelido não encontrado');
export const aliasTaken = () =>
  new CatalogError('conflict', 'Este apelido já está em uso');
export const aliasIsProductName = () =>
  new CatalogError('conflict', 'Já existe outro produto com esse nome');

export function registerCatalogErrors(registry: DomainErrorRegistry): void {
  registry.register(CatalogError, (error) => ({
    status: STATUS[error.kind],
    detail: error.message,
    ...(error.issues && { errors: error.issues }),
  }));
}
