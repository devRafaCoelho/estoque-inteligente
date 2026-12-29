import { createHash, randomBytes } from 'node:crypto';
import type {
  ForgotPasswordResponse,
  ResetPasswordRequest,
  ResetPasswordResponse,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { SafeEmail } from '../../shared/email/safe-email.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { passwordResetEmail } from './account.emails.js';
import { invalidResetLink, resetAccountNotFound } from './account.errors.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { isUsable } from './auth.service.js';
import { normalizeEmail } from './normalize.js';
import { PasswordHasher } from './password-hasher.js';
import { PasswordResetRepository } from './password-reset.repository.js';
import { UserRepository } from './user.repository.js';

const TTL_MINUTES = 45;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class PasswordResetService {
  constructor(
    @Inject(UserRepository)
    private readonly users: Pick<
      UserRepository,
      'findByEmail' | 'findById' | 'updatePassword' | 'lock'
    >,
    @Inject(AuthIdentityRepository)
    private readonly identities: Pick<AuthIdentityRepository, 'ensureLocal'>,
    @Inject(PasswordResetRepository)
    private readonly resets: Pick<
      PasswordResetRepository,
      'invalidateOpen' | 'create' | 'findValid' | 'consume'
    >,
    @Inject(PasswordHasher)
    private readonly hasher: Pick<PasswordHasher, 'hash'>,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(SafeEmail) private readonly email: Pick<SafeEmail, 'send'>,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'appUrl'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  /** Responde igual exista a conta ou não. */
  async request(email: string): Promise<ForgotPasswordResponse> {
    const user = await this.users.findByEmail(normalizeEmail(email));
    if (!isUsable(user)) return { requested: true };

    const token = randomBytes(32).toString('hex');
    await this.tx.run(async () => {
      // Dois pedidos simultâneos não deixam dois links válidos.
      await this.users.lock(user.id);
      await this.resets.invalidateOpen(user.id);
      await this.resets.create({
        userId: user.id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + TTL_MINUTES * 60_000),
      });
    });

    const url = `${this.config.appUrl}/resetar-senha?token=${token}`;
    await this.email.send(passwordResetEmail(user, url, TTL_MINUTES));
    return { requested: true };
  }

  async reset({
    token,
    password,
  }: ResetPasswordRequest): Promise<ResetPasswordResponse> {
    const found = await this.resets.findValid(hashToken(token));
    if (!found) throw invalidResetLink();
    const user = await this.users.findById(found.userId);
    if (!isUsable(user)) throw resetAccountNotFound();

    const passwordHash = await this.hasher.hash(password);
    await this.tx.run(async () => {
      await this.users.lock(user.id);
      if (!(await this.resets.consume(found.id))) throw invalidResetLink();
      await this.users.updatePassword(user.id, passwordHash);
      await this.identities.ensureLocal(user);
    });

    this.logger.info(
      { event: 'account.password_reset', userId: user.id },
      'account.password_reset',
    );
    return { reset: true };
  }
}
