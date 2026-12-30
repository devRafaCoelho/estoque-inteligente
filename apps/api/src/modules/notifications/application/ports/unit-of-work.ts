export interface UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T>;
  /** Agenda trabalho para depois da confirmação. Não deve lançar erros. */
  afterCommit(work: () => Promise<void>): void;
}
export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');
