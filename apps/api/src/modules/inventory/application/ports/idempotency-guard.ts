/** Identifica uma requisição repetível. */
export interface IdempotencyClaim {
  readonly key: string;
  readonly method: string;
  readonly path: string;
  /** Conteúdo validado da requisição. */
  readonly body: unknown;
}

export interface Guarded<T> {
  readonly body: T;
  readonly replayed: boolean;
}

export interface IdempotencyGuard {
  /**
   * Executa `work` uma vez por pessoa e chave, na mesma unidade de trabalho
   * em que guarda o resultado. Recusa a chave reusada com outro conteúdo.
   */
  once<T extends object>(
    userId: string,
    claim: IdempotencyClaim,
    work: () => Promise<T>,
  ): Promise<Guarded<T>>;
}
export const IDEMPOTENCY_GUARD = Symbol('IDEMPOTENCY_GUARD');
