import { Inject, Injectable } from '@nestjs/common';

/**
 * Efeito de outro contexto na exclusão de uma conta. Roda dentro da
 * transação da exclusão; lançar um erro cancela tudo (ADR-0022).
 */
export interface AccountDeletionHook {
  beforeDelete(userId: string): Promise<void>;
}

/** Hooks fornecidos na composição da aplicação. */
export const ACCOUNT_DELETION_HOOKS = Symbol('ACCOUNT_DELETION_HOOKS');

/** Registro em que outros módulos se inscrevem ao iniciar, sem ciclo. */
@Injectable()
export class AccountDeletionHooks {
  private readonly hooks: AccountDeletionHook[];

  constructor(@Inject(ACCOUNT_DELETION_HOOKS) initial: AccountDeletionHook[]) {
    this.hooks = [...initial];
  }

  /** Os inscritos rodam antes dos fornecidos, para recusar cedo. */
  register(hook: AccountDeletionHook): void {
    this.hooks.unshift(hook);
  }

  async run(userId: string): Promise<void> {
    for (const hook of this.hooks) await hook.beforeDelete(userId);
  }
}
