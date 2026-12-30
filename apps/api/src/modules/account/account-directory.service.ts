import { Injectable } from '@nestjs/common';
import { normalizeEmail } from './normalize.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository, type AccountSummary } from './user.repository.js';

export type { AccountSummary };
export type ListViewMode = 'list' | 'paper';

/** Serviço público do módulo para contas ativas e suas preferências. */
@Injectable()
export class AccountDirectoryService {
  constructor(
    private readonly users: UserRepository,
    private readonly preferences: PreferencesRepository,
  ) {}

  findById(id: string): Promise<AccountSummary | null> {
    return this.users.findSummary({ id });
  }

  findByEmail(email: string): Promise<AccountSummary | null> {
    return this.users.findSummary({ email: normalizeEmail(email) });
  }

  async findManyByIds(ids: string[]): Promise<AccountSummary[]> {
    return ids.length ? this.users.findSummaries(ids) : [];
  }

  async shoppingViewMode(userId: string): Promise<ListViewMode> {
    const prefs = await this.preferences.findByUser(userId);
    return prefs?.shoppingListViewMode === 'list' ? 'list' : 'paper';
  }

  async setShoppingViewMode(userId: string, mode: ListViewMode): Promise<void> {
    await this.preferences.createDefaults(userId);
    await this.preferences.update(userId, { shoppingListViewMode: mode });
  }
}
