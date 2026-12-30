import type {
  PasswordChangeRequest,
  Preferences,
  PreferencesUpdateRequest,
  User,
  UserUpdateRequest,
} from '@estoque/contracts';
import type {
  AccountFormValues,
  ChangePasswordFormValues,
} from './accountSchema';
import { digitsOnly } from './address';

export const ACCOUNT_FORM_DEFAULT_VALUES: AccountFormValues = {
  firstName: '',
  lastName: '',
  phone: '',
  cpf: '',
  zipCode: '',
  street: '',
  streetNumber: '',
  complement: '',
  neighborhood: '',
  city: '',
  defaultState: '',
};

export const CHANGE_PASSWORD_FORM_DEFAULT_VALUES: ChangePasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export function mapUserToAccountFormValues(
  user: User | null | undefined,
): AccountFormValues {
  return {
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    phone: user?.phone || '',
    cpf: user?.cpf || '',
    zipCode: user?.zipCode || '',
    street: user?.street || '',
    streetNumber: user?.streetNumber || '',
    complement: user?.complement || '',
    neighborhood: user?.neighborhood || '',
    city: user?.city || '',
    defaultState: user?.defaultState || '',
  };
}

/** Monta o body de PATCH /api/users/me a partir do formulário. */
export function buildUpdateMePayload(
  formData: AccountFormValues,
): UserUpdateRequest {
  return {
    firstName: formData.firstName.trim(),
    lastName: formData.lastName.trim(),
    phone: digitsOnly(formData.phone) || null,
    cpf: digitsOnly(formData.cpf) || null,
    zipCode: digitsOnly(formData.zipCode) || null,
    street: formData.street.trim() || null,
    streetNumber: formData.streetNumber.trim() || null,
    complement: formData.complement.trim() || null,
    neighborhood: formData.neighborhood.trim() || null,
    city: formData.city.trim() || null,
    defaultState: formData.defaultState || null,
  };
}

export function buildChangePasswordPayload(
  formData: ChangePasswordFormValues,
): PasswordChangeRequest {
  return {
    currentPassword: formData.currentPassword || '',
    newPassword: formData.newPassword,
  };
}

/** Preferências editáveis na tela; os dias ficam como texto enquanto digitados. */
export type PreferencesFormValues = Omit<
  Preferences,
  | 'consumptionNudgeDays'
  | 'lastEmailDigestAt'
  | 'shoppingListViewMode'
  | 'currency'
  | 'locale'
> & { consumptionNudgeDays: string | number };

export function mapPreferencesToFormValues(
  preferences: Preferences,
): PreferencesFormValues {
  return {
    notifyLowStock: preferences.notifyLowStock,
    notifyOutOfStock: preferences.notifyOutOfStock,
    notifyRepurchase: preferences.notifyRepurchase,
    notifyConsumptionNudge: preferences.notifyConsumptionNudge,
    notifyEmailDigest: preferences.notifyEmailDigest,
    pushEnabled: preferences.pushEnabled,
    consumptionNudgeDays: preferences.consumptionNudgeDays,
    quietHoursEnabled: preferences.quietHoursEnabled,
    quietHoursStart: preferences.quietHoursStart,
    quietHoursEnd: preferences.quietHoursEnd,
    quietHoursTimezone: preferences.quietHoursTimezone,
  };
}

export function buildUpdatePreferencesPayload(
  preferences: PreferencesFormValues,
): PreferencesUpdateRequest {
  return {
    notifyLowStock: Boolean(preferences.notifyLowStock),
    notifyOutOfStock: Boolean(preferences.notifyOutOfStock),
    notifyRepurchase: Boolean(preferences.notifyRepurchase),
    notifyConsumptionNudge: Boolean(preferences.notifyConsumptionNudge),
    notifyEmailDigest: Boolean(preferences.notifyEmailDigest),
    pushEnabled: Boolean(preferences.pushEnabled),
    consumptionNudgeDays: Number(preferences.consumptionNudgeDays),
    quietHoursEnabled: Boolean(preferences.quietHoursEnabled),
    quietHoursStart: preferences.quietHoursStart,
    quietHoursEnd: preferences.quietHoursEnd,
    quietHoursTimezone: preferences.quietHoursTimezone || 'America/Sao_Paulo',
  };
}
