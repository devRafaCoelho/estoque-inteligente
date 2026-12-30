import type { AccountDeleteResponse } from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { IdempotencyStore } from '../../shared/idempotency/idempotency.store.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { Outbox } from '../../shared/outbox/outbox.js';
import { AccountDeletionHooks } from './account-deletion.hook.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { isUsable } from './auth.service.js';
import { PasswordResetRepository } from './password-reset.repository.js';
import { UserRepository } from './user.repository.js';

@Injectable()
export class AccountDeletionService {
  constructor(
    @Inject(UserRepository)
    private readonly users: Pick<
      UserRepository,
      'findById' | 'lock' | 'anonymize'
    >,
    @Inject(AuthIdentityRepository)
    private readonly identities: Pick<AuthIdentityRepository, 'deleteAll'>,
    @Inject(PasswordResetRepository)
    private readonly resets: Pick<PasswordResetRepository, 'deleteAll'>,
    @Inject(AccountDeletionHooks)
    private readonly hooks: Pick<AccountDeletionHooks, 'run'>,
    @Inject(IdempotencyStore)
    private readonly idempotency: Pick<IdempotencyStore, 'deleteAll'>,
    @Inject(Outbox)
    private readonly outbox: Pick<Outbox, 'deleteProcessed'>,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  /** Idempotente: repetir não altera nada. */
  async delete(userId: string): Promise<AccountDeleteResponse> {
    const deleted = await this.tx.run(async () => {
      if (!isUsable(await this.users.findById(userId))) return false;
      // Os hooks vêm antes do lock da conta, na mesma ordem usada por
      // quem cria ou aceita entrar numa casa.
      await this.hooks.run(userId);
      await this.users.lock(userId);
      if (!isUsable(await this.users.findById(userId))) return false;

      await this.identities.deleteAll(userId);
      await this.resets.deleteAll(userId);
      // A conta é anonimizada, então a cascata da FK não acontece.
      await this.idempotency.deleteAll(userId);
      await this.outbox.deleteProcessed(userId);
      await this.users.anonymize(userId);
      return true;
    });

    if (deleted) {
      this.logger.info({ event: 'account.deleted', userId }, 'account.deleted');
    }
    return { deleted: true };
  }
}
