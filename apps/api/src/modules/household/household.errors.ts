import type { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';

type Kind = 'forbidden' | 'not-found' | 'conflict' | 'gone' | 'invalid';

const STATUS: Record<Kind, number> = {
  forbidden: 403,
  'not-found': 404,
  conflict: 409,
  gone: 410,
  invalid: 422,
};

/** Erro de negócio do módulo. A mensagem é exibida ao usuário. */
export class HouseholdError extends Error {
  constructor(
    readonly kind: Kind,
    message: string,
  ) {
    super(message);
    this.name = 'HouseholdError';
  }
}

export const notMember = () =>
  new HouseholdError('forbidden', 'Você não faz parte desta conta familiar');
export const notOwner = () =>
  new HouseholdError(
    'forbidden',
    'Apenas o dono da conta familiar pode fazer isso',
  );
export const householdNotFound = () =>
  new HouseholdError('not-found', 'Conta familiar não encontrada');
export const alreadyInHousehold = () =>
  new HouseholdError('conflict', 'Você já faz parte de uma conta familiar');
export const inviteNotFound = () =>
  new HouseholdError('not-found', 'Convite não encontrado');
export const inviteAlreadyAccepted = () =>
  new HouseholdError('conflict', 'Convite já foi aceito');

export function registerHouseholdErrors(registry: DomainErrorRegistry): void {
  registry.register(HouseholdError, (error) => ({
    status: STATUS[error.kind],
    detail: error.message,
  }));
}
