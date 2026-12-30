import { ResetPasswordRequestSchema } from '@estoque/contracts';
import { z } from 'zod';
import {
  confirmationField,
  passwordField,
  PASSWORDS_MISMATCH,
} from './formFields';

export const resetPasswordSchema = z
  .object({
    password: passwordField(
      ResetPasswordRequestSchema.shape.password,
      'Informe a nova senha',
    ),
    confirmPassword: confirmationField('Confirme a nova senha'),
  })
  .refine((v) => v.confirmPassword === v.password, PASSWORDS_MISMATCH);
export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
