import { ForgotPasswordRequestSchema } from '@estoque/contracts';
import { z } from 'zod';
import { emailField } from './formFields';

export const forgotPasswordSchema = z.object({
  email: emailField(ForgotPasswordRequestSchema.shape.email),
});
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
