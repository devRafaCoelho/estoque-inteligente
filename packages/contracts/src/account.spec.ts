import { describe, expect, it } from 'vitest';
import type { ZodType } from 'zod';
import {
  ForgotPasswordRequestSchema,
  LoginRequestSchema,
  OAuthRequestSchema,
  PasswordChangeRequestSchema,
  PreferencesUpdateRequestSchema,
  RegisterRequestSchema,
  ResetPasswordRequestSchema,
  UserResponseSchema,
  UserUpdateRequestSchema,
} from './index.js';

const credentials = {
  email: 'ana.souza+casa@example.com.br',
  password: 'Senha@1234',
};
const emptyProfile = {
  firstName: 'Ana',
  lastName: '',
  phone: null,
  cpf: null,
  zipCode: null,
  street: null,
  streetNumber: null,
  complement: null,
  neighborhood: null,
  city: null,
  defaultState: null,
};

describe('account contracts', () => {
  // Corpos iguais aos montados por authForm.js e accountForm.js no web.
  it.each<[string, ZodType, object]>([
    ['login', LoginRequestSchema, credentials],
    [
      'forgot password',
      ForgotPasswordRequestSchema,
      { email: credentials.email },
    ],
    [
      'reset password',
      ResetPasswordRequestSchema,
      { token: 'a'.repeat(64), password: credentials.password },
    ],
    [
      'register',
      RegisterRequestSchema,
      { firstName: 'Ana', lastName: '', ...credentials, defaultState: null },
    ],
    [
      'register with full name',
      RegisterRequestSchema,
      { name: 'Ana Souza', ...credentials, defaultState: 'sp' },
    ],
    ['oauth', OAuthRequestSchema, { idToken: 'token', fullName: null }],
    ['empty profile', UserUpdateRequestSchema, emptyProfile],
    [
      'filled profile',
      UserUpdateRequestSchema,
      {
        ...emptyProfile,
        phone: '(11) 98765-4321',
        cpf: '123.456.789-09',
        zipCode: '01001-000',
        avatarUrl: '',
      },
    ],
    [
      'password change',
      PasswordChangeRequestSchema,
      { currentPassword: '', newPassword: 'Outra@1234' },
    ],
    [
      'preferences',
      PreferencesUpdateRequestSchema,
      {
        notifyLowStock: true,
        notifyOutOfStock: true,
        notifyRepurchase: false,
        notifyConsumptionNudge: true,
        notifyEmailDigest: false,
        pushEnabled: false,
        consumptionNudgeDays: 5,
        quietHoursEnabled: true,
        quietHoursStart: '22:00',
        quietHoursEnd: '08:00',
        quietHoursTimezone: 'America/Sao_Paulo',
      },
    ],
  ])('accepts the %s body sent by the web [CA-17]', (_name, schema, body) => {
    expect(schema.parse(body)).toEqual(body);
  });

  it.each<[string, ZodType, object]>([
    [
      'short password',
      RegisterRequestSchema,
      { name: 'Ana', ...credentials, password: '123' },
    ],
    ['missing name', RegisterRequestSchema, credentials],
    [
      'invalid email',
      RegisterRequestSchema,
      { name: 'Ana', ...credentials, email: 'ana@' },
    ],
    ['empty profile patch', UserUpdateRequestSchema, {}],
    ['only unknown fields', UserUpdateRequestSchema, { status: 'deleted' }],
    ['short cpf', UserUpdateRequestSchema, { cpf: '123' }],
    ['empty preferences patch', PreferencesUpdateRequestSchema, {}],
    [
      'invalid time',
      PreferencesUpdateRequestSchema,
      { quietHoursStart: '24:00' },
    ],
  ])('rejects %s [CA-02]', (_name, schema, body) => {
    expect(schema.safeParse(body).success).toBe(false);
  });

  it('drops unknown input fields', () => {
    expect(LoginRequestSchema.parse({ ...credentials, admin: true })).toEqual(
      credentials,
    );
  });

  it('strips the password hash from the response [CA-05]', () => {
    const user = {
      ...emptyProfile,
      id: '1',
      lastName: null,
      name: 'Ana',
      email: 'legacy-address',
      avatarUrl: null,
      status: 'active',
      authProviders: ['local'],
      lastLoginAt: null,
      createdAt: '2026-12-29T12:00:00.000Z',
    };

    const parsed = UserResponseSchema.parse({
      user: { ...user, passwordHash: 'hash' },
    });

    expect(parsed).toEqual({ user });
  });
});
