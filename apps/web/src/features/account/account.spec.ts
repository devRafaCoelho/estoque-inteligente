import {
  ForgotPasswordRequestSchema,
  LoginRequestSchema,
  PasswordChangeRequestSchema,
  PreferencesUpdateRequestSchema,
  RegisterRequestSchema,
  ResetPasswordRequestSchema,
  UserUpdateRequestSchema,
  type Preferences,
  type User,
} from '@estoque/contracts';
import { describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import { ApiError } from '../../shared/api-client/errors';
import {
  ACCOUNT_FORM_DEFAULT_VALUES,
  buildChangePasswordPayload,
  buildUpdateMePayload,
  buildUpdatePreferencesPayload,
  CHANGE_PASSWORD_FORM_DEFAULT_VALUES,
  mapPreferencesToFormValues,
  mapUserToAccountFormValues,
} from './lib/accountForm';
import { accountSchema, changePasswordSchema } from './lib/accountSchema';
import { formatCpf, formatPhone, formatZipCode } from './lib/address';
import {
  buildForgotPasswordPayload,
  buildLoginPayload,
  buildRegisterPayload,
  buildResetPasswordPayload,
} from './lib/authForm';
import {
  deleteAccountAndSignOut,
  isDeleteAccountConfirmed,
} from './lib/deleteAccount';
import { forgotPasswordSchema } from './lib/forgotPasswordSchema';
import { loginSchema } from './lib/loginSchema';
import {
  registerAcessoSchema,
  registerDadosSchema,
  registerSchema,
} from './lib/registerSchema';
import { resetPasswordSchema } from './lib/resetPasswordSchema';
import { socialAuthIconOnly } from '../../shared/lib/socialAuthPresentation';
import {
  authEnterEnabled,
  authEnterTotalMs,
} from '../../shared/lib/authEnterMotion';
import { isAppleAuthConfigured } from './components/AppleSignInButton/AppleSignInButton';
import { authFormHeaderMb } from './components/AuthSplitLayout/AuthSplitLayout.styled';
import { LOGIN_PAGE_COPY } from './pages/LoginPage/loginPageCopy';
import { REGISTER_PAGE_COPY } from './pages/RegisterPage/registerPageCopy';

/** Primeira mensagem de cada campo, como o formulário mostra. */
function fieldErrors(schema: z.ZodType, value: unknown) {
  const errors: Record<string, string> = {};
  for (const issue of schema.safeParse(value).error?.issues ?? []) {
    errors[issue.path.join('.')] ??= issue.message;
  }
  return errors;
}

const PASSWORD = 'segredo123';
const registerValues = {
  firstName: ' Ana ',
  lastName: ' Souza ',
  defaultState: 'SP',
  email: 'Ana@Example.com',
  password: PASSWORD,
  confirmPassword: PASSWORD,
};
const accountValues = {
  ...ACCOUNT_FORM_DEFAULT_VALUES,
  firstName: 'Ana',
  lastName: 'Souza',
};
const passwordValues = {
  currentPassword: 'antiga123',
  newPassword: PASSWORD,
  confirmPassword: PASSWORD,
};

const user: User = {
  id: 'u1',
  firstName: 'Ana',
  lastName: null,
  name: 'Ana',
  email: 'ana@example.com',
  avatarUrl: null,
  phone: '11987654321',
  cpf: null,
  zipCode: null,
  street: null,
  streetNumber: null,
  complement: null,
  neighborhood: null,
  city: null,
  defaultState: 'SP',
  status: 'active',
  authProviders: ['password'],
  lastLoginAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const preferences: Preferences = {
  notifyLowStock: true,
  notifyOutOfStock: false,
  notifyRepurchase: true,
  notifyConsumptionNudge: true,
  notifyEmailDigest: false,
  consumptionNudgeDays: 5,
  pushEnabled: false,
  quietHoursEnabled: true,
  quietHoursStart: '22:00',
  quietHoursEnd: '08:00',
  quietHoursTimezone: 'America/Sao_Paulo',
  lastEmailDigestAt: null,
  shoppingListViewMode: 'list',
  currency: 'BRL',
  locale: 'pt-BR',
};

describe('auth form schemas', () => {
  it('accepts valid login credentials', () => {
    const values = { email: 'ana@example.com', password: 'x' };
    expect(loginSchema.parse(values)).toEqual(values);
  });

  it('requires login fields', () => {
    expect(fieldErrors(loginSchema, { email: '', password: '' })).toEqual({
      email: 'Informe o e-mail',
      password: 'Informe a senha',
    });
  });

  it('rejects an invalid e-mail', () => {
    expect(fieldErrors(forgotPasswordSchema, { email: 'ana@' })).toEqual({
      email: 'E-mail inválido',
    });
  });

  it('accepts a complete registration', () => {
    expect(registerSchema.parse(registerValues)).toEqual(registerValues);
  });

  it('requires name, last name and state on registration', () => {
    expect(
      fieldErrors(registerDadosSchema, {
        firstName: 'A',
        lastName: '  ',
        defaultState: '',
      }),
    ).toEqual({
      firstName: 'Nome muito curto',
      lastName: 'Informe o sobrenome',
      defaultState: 'Selecione a UF',
    });
  });

  it('reports short and mismatched passwords together', () => {
    expect(
      fieldErrors(registerAcessoSchema, {
        email: 'ana@example.com',
        password: 'curta',
        confirmPassword: 'outra',
      }),
    ).toEqual({
      password: 'Mínimo 8 caracteres',
      confirmPassword: 'As senhas não coincidem',
    });
  });

  it('reports an overly long name', () => {
    expect(
      fieldErrors(registerSchema, {
        ...registerValues,
        firstName: 'a'.repeat(151),
      }),
    ).toEqual({ firstName: 'Nome muito longo' });
  });

  it('requires the password confirmation on reset', () => {
    expect(
      fieldErrors(resetPasswordSchema, {
        password: PASSWORD,
        confirmPassword: '',
      }),
    ).toEqual({ confirmPassword: 'Confirme a nova senha' });
  });
});

describe('account form schemas', () => {
  it('accepts a profile without optional fields', () => {
    expect(accountSchema.safeParse(accountValues).success).toBe(true);
  });

  it('counts only digits in formatted fields', () => {
    const values = {
      ...accountValues,
      phone: '(11) 98765-4321',
      cpf: '123.456.789-09',
      zipCode: '01310-100',
    };
    expect(accountSchema.parse(values)).toEqual(values);
  });

  it('rejects incomplete phone, CPF and zip code', () => {
    expect(
      fieldErrors(accountSchema, {
        ...accountValues,
        phone: '123',
        cpf: '123',
        zipCode: '123',
      }),
    ).toEqual({
      phone: 'Telefone inválido',
      cpf: 'CPF deve ter 11 dígitos',
      zipCode: 'CEP deve ter 8 dígitos',
    });
  });

  it('applies the contract length limit to address fields', () => {
    expect(
      fieldErrors(accountSchema, {
        ...accountValues,
        streetNumber: '1'.repeat(21),
      }),
    ).toEqual({ streetNumber: 'Texto muito longo' });
  });

  it('validates a password change', () => {
    expect(changePasswordSchema.safeParse(passwordValues).success).toBe(true);
    expect(
      fieldErrors(changePasswordSchema, CHANGE_PASSWORD_FORM_DEFAULT_VALUES),
    ).toEqual({
      newPassword: 'Informe a nova senha',
      confirmPassword: 'Confirme a senha',
    });
    expect(
      fieldErrors(changePasswordSchema, {
        ...passwordValues,
        confirmPassword: 'diferente',
      }),
    ).toEqual({ confirmPassword: 'As senhas não coincidem' });
  });
});

describe('payload builders', () => {
  it('normalizes the e-mail and keeps the password intact', () => {
    const payload = buildLoginPayload({
      email: ' Ana@Example.COM ',
      password: ' pass ',
    });
    expect(payload).toEqual({ email: 'ana@example.com', password: ' pass ' });
    expect(LoginRequestSchema.safeParse(payload).success).toBe(true);

    const forgot = buildForgotPasswordPayload({ email: 'Ana@Example.com' });
    expect(forgot).toEqual({ email: 'ana@example.com' });
    expect(ForgotPasswordRequestSchema.safeParse(forgot).success).toBe(true);
  });

  it('builds a reset payload without the confirmation', () => {
    const token = 't'.repeat(32);
    const payload = buildResetPasswordPayload(token, {
      password: PASSWORD,
      confirmPassword: PASSWORD,
    });
    expect(payload).toEqual({ token, password: PASSWORD });
    expect(ResetPasswordRequestSchema.safeParse(payload).success).toBe(true);
  });

  it('builds a registration payload accepted by the contract', () => {
    const payload = buildRegisterPayload(registerValues);
    expect(payload).toEqual({
      firstName: 'Ana',
      lastName: 'Souza',
      email: 'ana@example.com',
      password: PASSWORD,
      defaultState: 'SP',
    });
    expect(RegisterRequestSchema.safeParse(payload).success).toBe(true);
  });

  it('maps missing user fields to empty form values', () => {
    expect(mapUserToAccountFormValues(null)).toEqual(
      ACCOUNT_FORM_DEFAULT_VALUES,
    );
    expect(mapUserToAccountFormValues(user)).toEqual({
      ...ACCOUNT_FORM_DEFAULT_VALUES,
      firstName: 'Ana',
      phone: '11987654321',
      defaultState: 'SP',
    });
  });

  it('builds a profile update with digits only and nulls for blanks', () => {
    const payload = buildUpdateMePayload({
      ...accountValues,
      phone: '(11) 98765-4321',
      zipCode: '01310-100',
      street: ' Av. Paulista ',
      complement: '   ',
    });
    expect(payload).toEqual({
      firstName: 'Ana',
      lastName: 'Souza',
      phone: '11987654321',
      cpf: null,
      zipCode: '01310100',
      street: 'Av. Paulista',
      streetNumber: null,
      complement: null,
      neighborhood: null,
      city: null,
      defaultState: null,
    });
    expect(UserUpdateRequestSchema.safeParse(payload).success).toBe(true);
  });

  it('builds a password change payload', () => {
    const payload = buildChangePasswordPayload(passwordValues);
    expect(payload).toEqual({
      currentPassword: 'antiga123',
      newPassword: PASSWORD,
    });
    expect(PasswordChangeRequestSchema.safeParse(payload).success).toBe(true);
  });

  it('builds a preferences update with numeric days', () => {
    const payload = buildUpdatePreferencesPayload({
      ...mapPreferencesToFormValues(preferences),
      consumptionNudgeDays: '7',
      quietHoursTimezone: '',
    });
    expect(payload).toMatchObject({
      notifyOutOfStock: false,
      consumptionNudgeDays: 7,
      quietHoursTimezone: 'America/Sao_Paulo',
    });
    expect(payload).not.toHaveProperty('currency');
    expect(PreferencesUpdateRequestSchema.safeParse(payload).success).toBe(
      true,
    );
  });

  it('formats Brazilian documents and contacts', () => {
    expect(formatZipCode('01310100')).toBe('01310-100');
    expect(formatPhone('11987654321')).toBe('(11) 98765-4321');
    expect(formatCpf('12345678909')).toBe('123.456.789-09');
  });
});

describe('account deletion', () => {
  function setup(deleteAccount = vi.fn(async () => ({ deleted: true }))) {
    const calls: string[] = [];
    const deps = {
      deleteAccount: vi.fn(async () => {
        await deleteAccount();
        calls.push('delete');
      }),
      clearSession: vi.fn(() => void calls.push('clear')),
      onDeleted: vi.fn(() => void calls.push('navigate')),
    };
    return { deps, calls };
  }

  it('accepts only the exact confirmation word [CA-01]', () => {
    expect(isDeleteAccountConfirmed('EXCLUIR')).toBe(true);
    for (const value of ['', 'excluir', 'EXCLUI', 'EXCLUIR!']) {
      expect(isDeleteAccountConfirmed(value)).toBe(false);
    }
  });

  it('does nothing without confirmation [CA-01]', async () => {
    const { deps } = setup();
    await expect(deleteAccountAndSignOut('excluir', deps)).resolves.toBe(false);
    expect(deps.deleteAccount).not.toHaveBeenCalled();
    expect(deps.clearSession).not.toHaveBeenCalled();
  });

  it('deletes the account and then ends the session [CA-01]', async () => {
    const { deps, calls } = setup();
    await expect(deleteAccountAndSignOut('EXCLUIR', deps)).resolves.toBe(true);
    expect(calls).toEqual(['delete', 'clear', 'navigate']);
  });

  it('keeps the session when the API refuses [CA-01]', async () => {
    const conflict = new ApiError('Remova os membros da casa', 409);
    const { deps } = setup(
      vi.fn(async () => {
        throw conflict;
      }),
    );
    await expect(deleteAccountAndSignOut('EXCLUIR', deps)).rejects.toBe(
      conflict,
    );
    expect(deps.clearSession).not.toHaveBeenCalled();
    expect(deps.onDeleted).not.toHaveBeenCalled();
  });
});

describe('socialAuthIconOnly', () => {
  it('shows only the icon on touch shells', () => {
    expect(socialAuthIconOnly('touch')).toBe(true);
  });

  it('keeps the label on desktop shells', () => {
    expect(socialAuthIconOnly('desktop')).toBe(false);
  });
});

describe('LOGIN_PAGE_COPY', () => {
  it('uses two short login title lines and a broken supporting text [CA-01]', () => {
    expect(LOGIN_PAGE_COPY.formTitleLines).toEqual([
      'Tudo o que tem na sua casa.',
      'Num só lugar.',
    ]);
    expect(LOGIN_PAGE_COPY.formSubtitleLines).toEqual([
      'Entre para ver o que está acabando',
      'e montar a lista de compras.',
    ]);
    expect(LOGIN_PAGE_COPY.formTitleLines.join(' ')).not.toBe(
      'Tudo o que tem em casa, num só lugar.',
    );
    expect(LOGIN_PAGE_COPY.formTitleLines).not.toContain('Acesse sua conta');
  });
});

describe('REGISTER_PAGE_COPY', () => {
  it('uses the inviting register title and supporting text [CA-01]', () => {
    expect(REGISTER_PAGE_COPY.formTitle).toBe(
      'Comece pelo que já tem em casa.',
    );
    expect(REGISTER_PAGE_COPY.formSubtitle).toBe(
      'Crie sua conta para ver o que está acabando e montar a lista de compras.',
    );
    expect(REGISTER_PAGE_COPY.formTitle).not.toBe('Crie sua conta');
  });
});

describe('isAppleAuthConfigured', () => {
  it('stays unconfigured without an Apple client id [CA-02]', () => {
    expect(isAppleAuthConfigured()).toBe(false);
  });
});

describe('authFormHeaderMb', () => {
  it('uses 40 px below the supporting text on login and register [CA-01]', () => {
    expect(authFormHeaderMb('spacious', 'touch') * 8).toBe(40);
    expect(authFormHeaderMb('spacious', 'desktop') * 8).toBe(40);
  });

  it('keeps the current gap on the other auth screens [CA-04]', () => {
    expect(authFormHeaderMb('default', 'touch') * 8).toBe(16);
    expect(authFormHeaderMb('default', 'desktop') * 8).toBe(24);
  });
});

describe('authEnterMotion', () => {
  it('finishes the login entrance within 1 second', () => {
    expect(authEnterEnabled(false)).toBe(true);
    expect(authEnterTotalMs(false)).toBeLessThanOrEqual(1000);
  });

  it('disables the entrance animation when motion is reduced', () => {
    expect(authEnterEnabled(true)).toBe(false);
    expect(authEnterTotalMs(true)).toBe(0);
  });
});
