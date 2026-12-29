import type {
  PasswordChangeRequest,
  PasswordChangeResponse,
  Preferences,
  PreferencesUpdateRequest,
  User,
  UserUpdateRequest,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { AccountError, userNotFound } from './account.errors.js';
import { toPreferences, toUser, type UserRow } from './account.mapper.js';
import { AuthIdentityRepository } from './auth-identity.repository.js';
import { isUsable } from './auth.service.js';
import { digitsOnly, emptyToNull, normalizeState } from './normalize.js';
import { PasswordHasher } from './password-hasher.js';
import { PreferencesRepository } from './preferences.repository.js';
import {
  PUSH_SUBSCRIPTIONS_READER,
  type PushSubscriptionsReader,
} from './push-subscriptions.reader.js';
import { UserRepository, type UserChanges } from './user.repository.js';

const DIGIT_FIELDS = new Set(['phone', 'cpf', 'zipCode']);

function toChanges(input: UserUpdateRequest): UserChanges {
  const changes: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) continue;
    if (DIGIT_FIELDS.has(key)) changes[key] = digitsOnly(value);
    else if (key === 'defaultState') changes[key] = normalizeState(value);
    else changes[key] = emptyToNull(value);
  }
  return changes;
}

@Injectable()
export class ProfileService {
  constructor(
    @Inject(UserRepository)
    private readonly users: Pick<
      UserRepository,
      'findById' | 'update' | 'updatePassword'
    >,
    @Inject(AuthIdentityRepository)
    private readonly identities: Pick<
      AuthIdentityRepository,
      'listProviders' | 'ensureLocal'
    >,
    @Inject(PreferencesRepository)
    private readonly preferences: Pick<
      PreferencesRepository,
      'createDefaults' | 'findByUser' | 'update'
    >,
    @Inject(PUSH_SUBSCRIPTIONS_READER)
    private readonly push: PushSubscriptionsReader,
    @Inject(PasswordHasher)
    private readonly hasher: Pick<PasswordHasher, 'hash' | 'compare'>,
    @Inject(TransactionRunner)
    private readonly tx: Pick<TransactionRunner, 'run'>,
  ) {}

  /** Um CPF repetido esbarra no índice único e vira 409 no filtro global. */
  async update(userId: string, input: UserUpdateRequest): Promise<User> {
    await this.requireUser(userId);
    const updated = await this.users.update(userId, toChanges(input));
    return toUser(updated, await this.identities.listProviders(userId));
  }

  async changePassword(
    userId: string,
    input: PasswordChangeRequest,
  ): Promise<PasswordChangeResponse> {
    const user = await this.requireUser(userId);
    if (
      user.passwordHash &&
      !(await this.hasher.compare(
        input.currentPassword ?? '',
        user.passwordHash,
      ))
    ) {
      throw new AccountError('invalid', 'Senha atual incorreta');
    }
    const passwordHash = await this.hasher.hash(input.newPassword);
    await this.tx.run(async () => {
      await this.users.updatePassword(userId, passwordHash);
      await this.identities.ensureLocal(user);
    });
    return { updated: true };
  }

  async getPreferences(userId: string): Promise<Preferences> {
    let row = await this.preferences.findByUser(userId);
    if (!row) {
      await this.requireUser(userId);
      await this.preferences.createDefaults(userId);
      row = await this.preferences.findByUser(userId);
    }
    if (!row)
      throw new AccountError('not-found', 'Preferências não encontradas');
    const pushEnabled = await this.push.hasAny(userId);
    if (row.pushEnabled !== pushEnabled) {
      row = await this.preferences.update(userId, { pushEnabled });
    }
    return toPreferences(row);
  }

  async updatePreferences(
    userId: string,
    input: PreferencesUpdateRequest,
  ): Promise<Preferences> {
    await this.requireUser(userId);
    await this.preferences.createDefaults(userId);
    return toPreferences(await this.preferences.update(userId, input));
  }

  private async requireUser(userId: string): Promise<UserRow> {
    const user = await this.users.findById(userId);
    if (!isUsable(user)) throw userNotFound();
    return user;
  }
}
