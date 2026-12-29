import { z } from 'zod';
import { atLeastOneField, clearable, EmailInputSchema } from './common.js';

const email = EmailInputSchema.max(255);
const password = z.string().min(8).max(128);
const firstName = z.string().min(2).max(150);
const lastName = clearable(z.string().max(150));
const state = clearable(z.string().length(2));
const text = (max: number) => clearable(z.string().max(max));
const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use o formato HH:mm');

/** Texto com pontuação livre; conta só os dígitos. Sem dígitos, apaga. */
const digits = (min: number, max: number, message: string) =>
  z
    .string()
    .refine((value) => {
      const count = value.replace(/\D/g, '').length;
      return count === 0 || (count >= min && count <= max);
    }, message)
    .nullable()
    .optional();

// Entradas

export const RegisterRequestSchema = z
  .object({
    firstName: firstName.optional(),
    lastName,
    name: firstName.optional(),
    email,
    password,
    defaultState: state,
  })
  .refine((body) => body.firstName !== undefined || body.name !== undefined, {
    message: 'Informe o nome',
    path: ['firstName'],
  });
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: EmailInputSchema,
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const OAuthRequestSchema = z.object({
  idToken: z.string().min(1),
  fullName: text(150),
});
export type OAuthRequest = z.infer<typeof OAuthRequestSchema>;

export const ForgotPasswordRequestSchema = z.object({ email });
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequestSchema>;

export const ResetPasswordRequestSchema = z.object({
  token: z.string().min(20).max(512),
  password,
});
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequestSchema>;

export const UserUpdateRequestSchema = atLeastOneField(
  z.object({
    firstName: firstName.optional(),
    lastName,
    defaultState: state,
    avatarUrl: clearable(z.url()),
    phone: digits(10, 13, 'Telefone inválido'),
    cpf: digits(11, 11, 'CPF deve ter 11 dígitos'),
    zipCode: digits(8, 8, 'CEP deve ter 8 dígitos'),
    street: text(255),
    streetNumber: text(20),
    complement: text(120),
    neighborhood: text(120),
    city: text(120),
  }),
);
export type UserUpdateRequest = z.infer<typeof UserUpdateRequestSchema>;

export const PreferencesUpdateRequestSchema = atLeastOneField(
  z.object({
    notifyLowStock: z.boolean().optional(),
    notifyOutOfStock: z.boolean().optional(),
    notifyRepurchase: z.boolean().optional(),
    notifyConsumptionNudge: z.boolean().optional(),
    notifyEmailDigest: z.boolean().optional(),
    pushEnabled: z.boolean().optional(),
    consumptionNudgeDays: z.int().min(1).max(30).optional(),
    quietHoursEnabled: z.boolean().optional(),
    quietHoursStart: time.optional(),
    quietHoursEnd: time.optional(),
    quietHoursTimezone: z.string().min(1).max(60).optional(),
    shoppingListViewMode: z.enum(['list', 'paper']).optional(),
  }),
);
export type PreferencesUpdateRequest = z.infer<
  typeof PreferencesUpdateRequestSchema
>;

export const PasswordChangeRequestSchema = z.object({
  currentPassword: z.string().nullable().optional(),
  newPassword: password,
});
export type PasswordChangeRequest = z.infer<typeof PasswordChangeRequestSchema>;

// Saídas: tolerantes com dados antigos, porque uma falha aqui vira 500.

export const UserSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string().nullable(),
  name: z.string(),
  email: z.string(),
  avatarUrl: z.string().nullable(),
  phone: z.string().nullable(),
  cpf: z.string().nullable(),
  zipCode: z.string().nullable(),
  street: z.string().nullable(),
  streetNumber: z.string().nullable(),
  complement: z.string().nullable(),
  neighborhood: z.string().nullable(),
  city: z.string().nullable(),
  defaultState: z.string().nullable(),
  status: z.string(),
  authProviders: z.array(z.string()),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
});
export type User = z.infer<typeof UserSchema>;

export const PreferencesSchema = z.object({
  notifyLowStock: z.boolean(),
  notifyOutOfStock: z.boolean(),
  notifyRepurchase: z.boolean(),
  notifyConsumptionNudge: z.boolean(),
  notifyEmailDigest: z.boolean(),
  consumptionNudgeDays: z.number(),
  pushEnabled: z.boolean(),
  quietHoursEnabled: z.boolean(),
  quietHoursStart: z.string(),
  quietHoursEnd: z.string(),
  quietHoursTimezone: z.string(),
  lastEmailDigestAt: z.string().nullable(),
  shoppingListViewMode: z.string(),
  currency: z.string(),
  locale: z.string(),
});
export type Preferences = z.infer<typeof PreferencesSchema>;

export const SessionResponseSchema = z.object({
  token: z.string(),
  user: UserSchema,
  isNewUser: z.boolean(),
});
export type SessionResponse = z.infer<typeof SessionResponseSchema>;

export const UserResponseSchema = z.object({ user: UserSchema });
export type UserResponse = z.infer<typeof UserResponseSchema>;

export const OAuthLinkResponseSchema = z.object({
  user: UserSchema,
  linked: z.boolean(),
});
export type OAuthLinkResponse = z.infer<typeof OAuthLinkResponseSchema>;

export const ForgotPasswordResponseSchema = z.object({
  requested: z.literal(true),
});
export type ForgotPasswordResponse = z.infer<
  typeof ForgotPasswordResponseSchema
>;

export const ResetPasswordResponseSchema = z.object({
  reset: z.literal(true),
});
export type ResetPasswordResponse = z.infer<typeof ResetPasswordResponseSchema>;

export const PreferencesResponseSchema = z.object({
  preferences: PreferencesSchema,
});
export type PreferencesResponse = z.infer<typeof PreferencesResponseSchema>;

export const PasswordChangeResponseSchema = z.object({
  updated: z.literal(true),
});
export type PasswordChangeResponse = z.infer<
  typeof PasswordChangeResponseSchema
>;

export const AccountDeleteResponseSchema = z.object({
  deleted: z.literal(true),
});
export type AccountDeleteResponse = z.infer<typeof AccountDeleteResponseSchema>;
