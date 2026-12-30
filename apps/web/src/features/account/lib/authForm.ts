import type {
  ForgotPasswordRequest,
  LoginRequest,
  RegisterRequest,
  ResetPasswordRequest,
} from '@estoque/contracts';
import type { ForgotPasswordFormValues } from './forgotPasswordSchema';
import type { LoginFormValues } from './loginSchema';
import type { RegisterFormValues } from './registerSchema';
import type { ResetPasswordFormValues } from './resetPasswordSchema';

const normalizeEmail = (email: string) => email.trim().toLowerCase();

export function buildLoginPayload(formData: LoginFormValues): LoginRequest {
  return {
    email: normalizeEmail(formData.email),
    password: formData.password,
  };
}

export function buildForgotPasswordPayload(
  formData: ForgotPasswordFormValues,
): ForgotPasswordRequest {
  return { email: normalizeEmail(formData.email) };
}

export function buildResetPasswordPayload(
  token: string,
  formData: ResetPasswordFormValues,
): ResetPasswordRequest {
  return { token, password: formData.password };
}

/** Cadastro inicial com nome e sobrenome separados. */
export function buildRegisterPayload(
  formData: RegisterFormValues,
): RegisterRequest {
  return {
    firstName: formData.firstName.trim(),
    lastName: formData.lastName.trim(),
    email: normalizeEmail(formData.email),
    password: formData.password,
    defaultState: formData.defaultState || null,
  };
}
