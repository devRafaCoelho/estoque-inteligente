import type { Preferences } from '@estoque/contracts';
import { Injectable } from '@nestjs/common';
import { toPreferences } from './account.mapper.js';
import { normalizeEmail } from './normalize.js';
import { PreferencesRepository } from './preferences.repository.js';
import { UserRepository, type AccountSummary } from './user.repository.js';

export type { AccountSummary };
export type ListViewMode = 'list' | 'paper';

export interface NotificationRecipient {
  account: AccountSummary;
  preferences: Preferences;
  lastDigestAt: Date | null;
}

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

  activeIds(): Promise<string[]> {
    return this.users.listActiveIds();
  }

  digestSubscriberIds(): Promise<string[]> {
    return this.users.listActiveIds({ digestOnly: true });
  }

  async notificationRecipient(
    userId: string,
  ): Promise<NotificationRecipient | null> {
    const account = await this.users.findSummary({ id: userId });
    if (!account) return null;
    let row = await this.preferences.findByUser(userId);
    if (!row) {
      await this.preferences.createDefaults(userId);
      row = await this.preferences.findByUser(userId);
    }
    return (
      row && {
        account,
        preferences: toPreferences(row),
        lastDigestAt: row.lastEmailDigestAt,
      }
    );
  }

  setPushEnabled(userId: string, enabled: boolean): Promise<void> {
    return this.preferences.setPushEnabled(userId, enabled);
  }

  /** Devolve `false` se outro processo já mudou a data. */
  swapDigestAt(
    userId: string,
    from: Date | null,
    to: Date | null,
  ): Promise<boolean> {
    return this.preferences.swapDigestAt(userId, from, to);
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
