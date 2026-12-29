import type { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';

type Kind =
  | 'invalid'
  | 'unauthenticated'
  | 'forbidden'
  | 'not-found'
  | 'conflict'
  | 'unavailable';

const STATUS: Record<Kind, number> = {
  invalid: 400,
  unauthenticated: 401,
  forbidden: 403,
  'not-found': 404,
  conflict: 409,
  unavailable: 503,
};

/** Erro de negócio do módulo. A mensagem é exibida ao usuário. */
export class AccountError extends Error {
  constructor(
    readonly kind: Kind,
    message: string,
  ) {
    super(message);
    this.name = 'AccountError';
  }
}

export const emailTaken = () =>
  new AccountError('conflict', 'E-mail já cadastrado');
export const invalidCredentials = () =>
  new AccountError('unauthenticated', 'Credenciais inválidas');
export const socialOnlyAccount = () =>
  new AccountError(
    'unauthenticated',
    'Esta conta usa login social. Entre com Google ou Apple, ou defina uma senha em Minha conta',
  );
export const userNotFound = () =>
  new AccountError('not-found', 'Usuário não encontrado');

export const invalidResetLink = () =>
  new AccountError('invalid', 'Link de redefinição inválido ou expirado');
export const resetAccountNotFound = () =>
  new AccountError('not-found', 'Conta não encontrada');

export function registerAccountErrors(registry: DomainErrorRegistry): void {
  registry.register(AccountError, (error) => ({
    status: STATUS[error.kind],
    detail: error.message,
  }));
}
