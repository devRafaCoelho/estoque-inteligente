import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import type { UnitOfWork } from '../../../application/ports/unit-of-work.js';

export class TransactionalUnitOfWork implements UnitOfWork {
  constructor(private readonly tx: TransactionRunner) {}

  run<T>(work: () => Promise<T>): Promise<T> {
    return this.tx.run(work);
  }
}
