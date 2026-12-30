import { AsyncLocalStorage } from 'node:async_hooks';
import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import type { UnitOfWork } from '../../../application/ports/unit-of-work.js';

type Work = () => Promise<void>;

export class TransactionalUnitOfWork implements UnitOfWork {
  private readonly owned = new AsyncLocalStorage<Work[]>();
  private readonly background = new Set<Promise<void>>();

  constructor(private readonly tx: TransactionRunner) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    if (this.tx.inTransaction) return work();
    const later: Work[] = [];
    const result = await this.owned.run(later, () => this.tx.run(work));
    for (const next of later) await next();
    return result;
  }

  afterCommit(work: Work): void {
    const later = this.owned.getStore();
    if (later) {
      this.tx.afterCommit(() => void later.push(work));
      return;
    }
    // Dentro de uma transação externa, como a entrega do outbox.
    this.tx.afterCommit(() => {
      const running = work().finally(() => this.background.delete(running));
      this.background.add(running);
    });
  }

  /** Espera as entregas iniciadas em segundo plano. */
  async settle(): Promise<void> {
    await Promise.allSettled(this.background);
  }
}
