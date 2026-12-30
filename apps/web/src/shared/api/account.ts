import {
  AccountDeleteResponseSchema,
  ForgotPasswordResponseSchema,
  OAuthLinkResponseSchema,
  PasswordChangeResponseSchema,
  PreferencesResponseSchema,
  ResetPasswordResponseSchema,
  SessionResponseSchema,
  UserResponseSchema,
  type ForgotPasswordRequest,
  type LoginRequest,
  type OAuthRequest,
  type PasswordChangeRequest,
  type PreferencesUpdateRequest,
  type RegisterRequest,
  type ResetPasswordRequest,
  type UserUpdateRequest,
} from '@estoque/contracts';
import { api, ApiError, isTransientError } from '../api-client';
import { createCachedLoader } from '../lib/cached-loader';

const AUTH = '/api/auth';
const ME = '/api/users/me';

/** Cobre a partida a frio do Render Free. */
async function withRetry<T>(request: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      if (!isTransientError(error) || attempt > 3) throw error;
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
}

export function socialAuthErrorMessage(error: unknown, fallback?: string) {
  if (error instanceof ApiError && error.message) return error.message;
  return fallback || 'Não foi possível entrar. Tente novamente.';
}

const apple = ({ idToken, fullName }: OAuthRequest) => ({
  idToken,
  fullName: fullName || null,
});

export const register = (body: RegisterRequest) =>
  api.post(`${AUTH}/register`, SessionResponseSchema, body);
export const login = (body: LoginRequest) =>
  api.post(`${AUTH}/login`, SessionResponseSchema, body);
export const forgotPassword = (body: ForgotPasswordRequest) =>
  api.post(`${AUTH}/forgot-password`, ForgotPasswordResponseSchema, body);
export const resetPassword = (body: ResetPasswordRequest) =>
  api.post(`${AUTH}/reset-password`, ResetPasswordResponseSchema, body);
export const loginWithGoogle = (body: OAuthRequest) =>
  withRetry(() => api.post(`${AUTH}/google`, SessionResponseSchema, body));
export const loginWithApple = (body: OAuthRequest) =>
  withRetry(() =>
    api.post(`${AUTH}/apple`, SessionResponseSchema, apple(body)),
  );
export const linkGoogle = (body: OAuthRequest) =>
  api.post(`${AUTH}/link/google`, OAuthLinkResponseSchema, body);
export const linkApple = (body: OAuthRequest) =>
  api.post(`${AUTH}/link/apple`, OAuthLinkResponseSchema, apple(body));
export const getMe = () => api.get(`${AUTH}/me`, UserResponseSchema);

export const updateMe = (body: UserUpdateRequest) =>
  api.patch(ME, UserResponseSchema, body);

const preferences = createCachedLoader(() =>
  api.get(`${ME}/preferences`, PreferencesResponseSchema),
);
export const getMyPreferences = (force = false) =>
  preferences.load(force === true);

export async function updateMyPreferences(body: PreferencesUpdateRequest) {
  const data = await api.patch(
    `${ME}/preferences`,
    PreferencesResponseSchema,
    body,
  );
  preferences.clear();
  return data;
}

export const changeMyPassword = (body: PasswordChangeRequest) =>
  api.post(`${ME}/password`, PasswordChangeResponseSchema, body);
export const deleteMyAccount = () =>
  api.delete(ME, AccountDeleteResponseSchema);
