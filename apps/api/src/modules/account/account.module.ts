import { Module } from '@nestjs/common';
import { AccountDirectoryService } from './account-directory.service.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { PasswordResetRepository } from './password-reset.repository.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository } from './user.repository.js';

@Module({
  providers: [
    UserRepository,
    AuthIdentityRepository,
    PreferencesRepository,
    PasswordResetRepository,
    AccountDirectoryService,
  ],
  exports: [AccountDirectoryService],
})
export class AccountModule {}
