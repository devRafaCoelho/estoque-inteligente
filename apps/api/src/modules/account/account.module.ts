import {
  Module,
  type DynamicModule,
  type OnModuleInit,
  type Type,
} from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../../shared/config/config.js';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { AccountDeletionHooks } from './account-deletion.hook.js';
import { AccountDeletionService } from './account-deletion.service.js';
import { AccountDirectoryService } from './account-directory.service.js';
import { registerAccountErrors } from './account.errors.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { OAuthService } from './oauth.service.js';
import { AppleOAuthProvider } from './oauth/apple-oauth.provider.js';
import { GoogleOAuthProvider } from './oauth/google-oauth.provider.js';
import { OAUTH_PROVIDERS, type OAuthProvider } from './oauth/oauth-provider.js';
import { PasswordHasher } from './password-hasher.js';
import { PasswordResetService } from './password-reset.service.js';
import { PasswordResetRepository } from './password-reset.repository.js';
import { PreferencesRepository } from './preferences.repository.js';
import { ProfileService } from './profile.service.js';
import { UsersController } from './users.controller.js';
import { UserRepository } from './user.repository.js';

@Module({
  controllers: [AuthController, UsersController],
  providers: [
    UserRepository,
    AuthIdentityRepository,
    PreferencesRepository,
    PasswordResetRepository,
    PasswordHasher,
    AuthService,
    PasswordResetService,
    OAuthService,
    ProfileService,
    {
      provide: OAUTH_PROVIDERS,
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig): OAuthProvider[] => [
        new GoogleOAuthProvider(config.googleClientId),
        new AppleOAuthProvider(config.appleClientId),
      ],
    },
    AccountDeletionHooks,
    AccountDeletionService,
    AccountDirectoryService,
  ],
  exports: [AccountDirectoryService, AccountDeletionHooks],
})
export class AccountModule implements OnModuleInit {
  /** `compat` fornece as implementações das interfaces de outros contextos. */
  static withCompat(compat: Type): DynamicModule {
    return { module: AccountModule, imports: [compat] };
  }

  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    registerAccountErrors(this.errors);
  }
}
