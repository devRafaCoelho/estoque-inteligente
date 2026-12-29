import type {
  LoginRequest,
  RegisterRequest,
  SessionResponse,
  User,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { TokenIssuer } from '../../shared/auth/token-issuer.js';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import {
  isUniqueViolation,
  TransactionRunner,
} from '../../shared/database/transaction-runner.js';
import { SafeEmail } from '../../shared/email/safe-email.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { welcomeEmail } from './account.emails.js';
import {
  emailTaken,
  invalidCredentials,
  socialOnlyAccount,
  userNotFound,
} from './account.errors.js';
import { toUser, type UserRow } from './account.mapper.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import {
  normalizeEmail,
  normalizeState,
  resolvePersonName,
} from './normalize.js';
import { PasswordHasher } from './password-hasher.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository } from './user.repository.js';

/** Conta que ainda pode ser usada. */
export const isUsable = (user: UserRow | null): user is UserRow =>
  user !== null && user.status !== 'deleted';

@Injectable()
export class AuthService {
  constructor(
    @Inject(UserRepository)
    private readonly users: Pick<
      UserRepository,
      'findByEmail' | 'findById' | 'create' | 'touchLastLogin'
    >,
    @Inject(AuthIdentityRepository)
    private readonly identities: Pick<
      AuthIdentityRepository,
      'create' | 'listProviders'
    >,
    @Inject(PreferencesRepository)
    private readonly preferences: Pick<PreferencesRepository, 'createDefaults'>,
    @Inject(PasswordHasher)
    private readonly hasher: Pick<PasswordHasher, 'hash' | 'compare'>,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(TokenIssuer) private readonly tokens: Pick<TokenIssuer, 'issue'>,
    @Inject(SafeEmail) private readonly email: Pick<SafeEmail, 'send'>,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'appUrl'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async register(input: RegisterRequest): Promise<SessionResponse> {
    const email = normalizeEmail(input.email);
    if (await this.users.findByEmail(email)) throw emailTaken();

    // Fora da transação: o bcrypt é lento de propósito.
    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.tx
      .run(async () => {
        const created = await this.users.create({
          ...resolvePersonName(input),
          email,
          passwordHash,
          defaultState: normalizeState(input.defaultState),
        });
        await this.preferences.createDefaults(created.id);
        await this.identities.create({
          userId: created.id,
          provider: 'local',
          providerUserId: created.id,
          email,
          emailVerified: false,
        });
        return created;
      })
      .catch((error: unknown) => {
        // Outro cadastro com o mesmo e-mail venceu a corrida.
        throw isUniqueViolation(error) ? emailTaken() : error;
      });

    this.logger.info(
      { event: 'account.registered', userId: user.id, provider: 'local' },
      'account.registered',
    );
    await this.email.send(welcomeEmail(user, 'local', this.config.appUrl));
    return this.issueSession(user, ['local'], true);
  }

  async login(input: LoginRequest): Promise<SessionResponse> {
    const user = await this.users.findByEmail(normalizeEmail(input.email));
    if (!isUsable(user)) {
      this.loginFailed(user ? 'deleted' : 'unknown_account');
      throw invalidCredentials();
    }
    if (!user.passwordHash) {
      this.loginFailed('social_only');
      throw socialOnlyAccount();
    }
    if (!(await this.hasher.compare(input.password, user.passwordHash))) {
      this.loginFailed('wrong_password');
      throw invalidCredentials();
    }
    await this.users.touchLastLogin(user.id);
    return this.issueSession(
      user,
      await this.identities.listProviders(user.id),
    );
  }

  async me(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!isUsable(user)) throw userNotFound();
    return toUser(user, await this.identities.listProviders(user.id));
  }

  issueSession(
    user: UserRow,
    providers: string[],
    isNewUser = false,
  ): SessionResponse {
    return {
      token: this.tokens.issue(user),
      user: toUser(user, providers),
      isNewUser,
    };
  }

  private loginFailed(reason: string): void {
    this.logger.info(
      { event: 'account.login_failed', reason },
      'account.login_failed',
    );
  }
}
