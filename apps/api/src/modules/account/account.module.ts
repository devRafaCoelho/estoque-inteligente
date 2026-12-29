import { Module, type OnModuleInit } from '@nestjs/common';
import { DomainErrorRegistry } from '../../shared/errors/domain-error.registry.js';
import { AccountDirectoryService } from './account-directory.service.js';
import { registerAccountErrors } from './account.errors.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { PasswordHasher } from './password-hasher.js';
import { PasswordResetService } from './password-reset.service.js';
import { PasswordResetRepository } from './password-reset.repository.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository } from './user.repository.js';

@Module({
  controllers: [AuthController],
  providers: [
    UserRepository,
    AuthIdentityRepository,
    PreferencesRepository,
    PasswordResetRepository,
    PasswordHasher,
    AuthService,
    PasswordResetService,
    AccountDirectoryService,
  ],
  exports: [AccountDirectoryService],
})
export class AccountModule implements OnModuleInit {
  constructor(private readonly errors: DomainErrorRegistry) {}

  onModuleInit(): void {
    registerAccountErrors(this.errors);
  }
}
