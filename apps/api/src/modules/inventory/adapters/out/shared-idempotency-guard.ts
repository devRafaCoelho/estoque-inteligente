import {
  IdempotencyMismatchError,
  type IdempotencyStore,
} from '../../../../shared/idempotency/idempotency.store.js';
import type {
  Guarded,
  IdempotencyClaim,
  IdempotencyGuard,
} from '../../application/ports/idempotency-guard.js';
import { IdempotencyKeyReusedError } from '../../domain/errors.js';

export class SharedIdempotencyGuard implements IdempotencyGuard {
  constructor(private readonly store: Pick<IdempotencyStore, 'run'>) {}

  async once<T extends object>(
    userId: string,
    claim: IdempotencyClaim,
    work: () => Promise<T>,
  ): Promise<Guarded<T>> {
    try {
      return await this.store.run({ ...claim, userId }, work);
    } catch (error) {
      if (error instanceof IdempotencyMismatchError) {
        throw new IdempotencyKeyReusedError();
      }
      throw error;
    }
  }
}
