/** Executa o trabalho de forma atômica. Chamadas aninhadas participam da mesma unidade. */
export interface UnitOfWork {
  run<T>(work: () => Promise<T>): Promise<T>;
}
export const UNIT_OF_WORK = Symbol('UNIT_OF_WORK');
