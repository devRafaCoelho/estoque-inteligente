import type {
  OAuthLinkResponse,
  OAuthRequest,
  SessionResponse,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { PinoLogger } from 'nestjs-pino';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import {
  isUniqueViolation,
  TransactionRunner,
} from '../../shared/database/transaction-runner.js';
import { SafeEmail } from '../../shared/email/safe-email.js';
import type { EventLogger } from '../../shared/logging/logger.js';
import { welcomeEmail } from './account.emails.js';
import { AccountError, userNotFound } from './account.errors.js';
import { toUser, type UserRow } from './account.mapper.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { AuthService, isUsable } from './auth.service.js';
import { normalizeEmail, splitPersonName } from './normalize.js';
import {
  OAUTH_PROVIDERS,
  type OAuthProfile,
  type OAuthProvider,
  type SocialProvider,
} from './oauth/oauth-provider.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository } from './user.repository.js';

@Injectable()
export class OAuthService {
  constructor(
    @Inject(OAUTH_PROVIDERS) private readonly providers: OAuthProvider[],
    @Inject(UserRepository)
    private readonly users: Pick<
      UserRepository,
      'findByEmail' | 'findById' | 'create' | 'update' | 'touchLastLogin'
    >,
    @Inject(AuthIdentityRepository)
    private readonly identities: Pick<
      AuthIdentityRepository,
      'findByProvider' | 'create' | 'listProviders' | 'touchLastUsed'
    >,
    @Inject(PreferencesRepository)
    private readonly preferences: Pick<PreferencesRepository, 'createDefaults'>,
    @Inject(AuthService)
    private readonly auth: Pick<AuthService, 'issueSession'>,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
    @Inject(SafeEmail) private readonly email: Pick<SafeEmail, 'send'>,
    @Inject(APP_CONFIG) private readonly config: Pick<AppConfig, 'appUrl'>,
    @Inject(PinoLogger) private readonly logger: EventLogger,
  ) {}

  async login(
    provider: SocialProvider,
    request: OAuthRequest,
  ): Promise<SessionResponse> {
    const profile = await this.verify(provider, request);
    try {
      return await this.signIn(profile);
    } catch (error) {
      // Outro primeiro acesso simultâneo venceu; a repetição encontra o vínculo.
      if (isUniqueViolation(error)) return this.signIn(profile);
      throw error;
    }
  }

  async link(
    userId: string,
    provider: SocialProvider,
    request: OAuthRequest,
  ): Promise<OAuthLinkResponse> {
    const profile = await this.verify(provider, request);
    const result = await this.tx.run(async () => {
      const user = await this.users.findById(userId);
      if (!isUsable(user)) throw userNotFound();
      const existing = await this.identities.findByProvider(
        profile.provider,
        profile.providerUserId,
      );
      if (existing && existing.userId !== userId) {
        throw new AccountError(
          'conflict',
          'Esta conta social já está vinculada a outro usuário',
        );
      }
      const current = existing
        ? user
        : await this.attach(user, profile, user.email);
      return {
        user: toUser(current, await this.identities.listProviders(userId)),
        linked: !existing,
      };
    });
    if (result.linked) this.logLinked(userId, provider);
    return result;
  }

  private verify(
    provider: SocialProvider,
    { idToken, fullName }: OAuthRequest,
  ) {
    const strategy = this.providers.find((p) => p.name === provider);
    if (!strategy)
      throw new AccountError('unavailable', 'Provedor de login indisponível');
    return strategy.verify(idToken, { fullName });
  }

  private async signIn(profile: OAuthProfile): Promise<SessionResponse> {
    const identity = await this.identities.findByProvider(
      profile.provider,
      profile.providerUserId,
    );
    if (identity) {
      const user = await this.users.findById(identity.userId);
      if (!isUsable(user)) {
        throw new AccountError(
          'forbidden',
          'Conta associada a este login está indisponível',
        );
      }
      await this.identities.touchLastUsed(identity.id);
      await this.users.touchLastLogin(user.id);
      return this.auth.issueSession(
        user,
        await this.identities.listProviders(user.id),
      );
    }

    const email = normalizeEmail(
      profile.email ??
        `${profile.provider}_${profile.providerUserId}@users.estoque-inteligente.local`,
    );
    const { user, providers, isNewUser } = await this.tx.run(async () => {
      const existing = profile.email
        ? await this.users.findByEmail(email)
        : null;
      let current: UserRow;
      if (existing) {
        if (!isUsable(existing)) {
          throw new AccountError(
            'forbidden',
            'Conta associada a este e-mail está encerrada',
          );
        }
        // Sem essa prova, qualquer um poderia tomar a conta informando o e-mail dela.
        if (!profile.emailVerified) {
          throw new AccountError(
            'forbidden',
            'O provedor não confirmou este e-mail. Entre com sua senha e vincule o login em Minha conta',
          );
        }
        current = await this.attach(existing, profile, email);
      } else {
        current = await this.users.create({
          ...splitPersonName(profile.name?.trim() || email.split('@')[0]),
          email,
          passwordHash: null,
          avatarUrl: profile.avatarUrl,
        });
        await this.preferences.createDefaults(current.id);
        await this.createIdentity(current, profile, email);
      }
      await this.users.touchLastLogin(current.id);
      return {
        user: current,
        providers: await this.identities.listProviders(current.id),
        isNewUser: !existing,
      };
    });

    if (isNewUser) {
      this.logger.info(
        {
          event: 'account.registered',
          userId: user.id,
          provider: profile.provider,
        },
        'account.registered',
      );
      await this.email.send(
        welcomeEmail(user, profile.provider, this.config.appUrl),
      );
    } else {
      this.logLinked(user.id, profile.provider);
    }
    return this.auth.issueSession(user, providers, isNewUser);
  }

  private async attach(
    user: UserRow,
    profile: OAuthProfile,
    fallbackEmail: string,
  ): Promise<UserRow> {
    await this.createIdentity(user, profile, fallbackEmail);
    return !user.avatarUrl && profile.avatarUrl
      ? this.users.update(user.id, { avatarUrl: profile.avatarUrl })
      : user;
  }

  private createIdentity(
    user: UserRow,
    profile: OAuthProfile,
    fallbackEmail: string,
  ) {
    return this.identities.create({
      userId: user.id,
      provider: profile.provider,
      providerUserId: profile.providerUserId,
      email: profile.email ?? fallbackEmail,
      emailVerified: profile.emailVerified,
    });
  }

  private logLinked(userId: string, provider: string) {
    this.logger.info(
      { event: 'account.oauth_linked', userId, provider },
      'account.oauth_linked',
    );
  }
}
