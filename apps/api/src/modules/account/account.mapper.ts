import type { Preferences, User } from '@estoque/contracts';
import type {
  User as UserRow,
  UserPreferences as PreferencesRow,
} from '../../generated/prisma/client.js';
import { displayName, timeToText } from './normalize.js';

export type { PreferencesRow, UserRow };

const iso = (value: Date | null) => value?.toISOString() ?? null;

/** Uma conta com senha sempre conta `local` entre as formas de acesso. */
export function authProvidersOf(user: UserRow, providers: string[]): string[] {
  const unique = new Set(providers);
  if (user.passwordHash) unique.add('local');
  return [...unique];
}

export function toUser(row: UserRow, providers: string[]): User {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName || null,
    name: displayName(row),
    email: row.email,
    avatarUrl: row.avatarUrl || null,
    phone: row.phone || null,
    cpf: row.cpf || null,
    zipCode: row.zipCode || null,
    street: row.street || null,
    streetNumber: row.streetNumber || null,
    complement: row.complement || null,
    neighborhood: row.neighborhood || null,
    city: row.city || null,
    defaultState: row.defaultState || null,
    status: row.status,
    authProviders: authProvidersOf(row, providers),
    lastLoginAt: iso(row.lastLoginAt),
    createdAt: row.createdAt.toISOString(),
  };
}

export function toPreferences(row: PreferencesRow): Preferences {
  return {
    notifyLowStock: row.notifyLowStock,
    notifyOutOfStock: row.notifyOutOfStock,
    notifyRepurchase: row.notifyRepurchase,
    notifyConsumptionNudge: row.notifyConsumptionNudge,
    notifyEmailDigest: row.notifyEmailDigest,
    consumptionNudgeDays: row.consumptionNudgeDays || 5,
    pushEnabled: row.pushEnabled,
    quietHoursEnabled: row.quietHoursEnabled,
    quietHoursStart: timeToText(row.quietHoursStart),
    quietHoursEnd: timeToText(row.quietHoursEnd),
    quietHoursTimezone: row.quietHoursTimezone || 'America/Sao_Paulo',
    lastEmailDigestAt: iso(row.lastEmailDigestAt),
    shoppingListViewMode: row.shoppingListViewMode || 'paper',
    currency: row.currency || 'BRL',
    locale: row.locale || 'pt-BR',
  };
}
