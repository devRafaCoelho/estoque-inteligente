import type { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';

/** Erro de negócio do módulo. A mensagem é exibida ao usuário. */
export class ShoppingError extends Error {
  constructor(
    readonly status: 400 | 403 | 404 | 410 | 422,
    message: string,
  ) {
    super(message);
    this.name = 'ShoppingError';
  }
}

const error = (status: ShoppingError['status'], message: string) => () =>
  new ShoppingError(status, message);

export const unsupportedMode = error(
  400,
  'Nesta versão só o modo rules está disponível',
);
export const emptyAddition = error(
  422,
  'Informe o que deseja adicionar à lista',
);
export const itemNotFound = error(404, 'Item não encontrado');
export const productNotFound = error(404, 'Produto não encontrado');
export const noListToShare = error(
  404,
  'Nenhuma lista ativa para compartilhar',
);
export const cannotShare = error(
  403,
  'Sem permissão para compartilhar esta lista',
);
export const shareNotFound = error(404, 'Compartilhamento não encontrado');
export const cannotRevoke = error(
  403,
  'Sem permissão para revogar este compartilhamento',
);
export const alreadyRevoked = error(404, 'Compartilhamento já revogado');
export const invalidToken = error(404, 'Token inválido');
export const invalidLink = error(404, 'Link inválido, expirado ou revogado');
export const inactiveList = error(410, 'Esta lista não está mais ativa');
export const sharedItemNotFound = error(404, 'Item não encontrado nesta lista');

export function registerShoppingErrors(registry: DomainErrorRegistry): void {
  registry.register(ShoppingError, (e) => ({
    status: e.status,
    detail: e.message,
  }));
}
