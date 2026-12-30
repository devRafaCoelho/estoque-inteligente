import { LoginRequestSchema } from '@estoque/contracts';
import { z } from 'zod';
import { emailField, passwordField } from './formFields';

const { email, password } = LoginRequestSchema.shape;

export const loginSchema = z.object({
  email: emailField(email),
  password: passwordField(password, 'Informe a senha'),
});
export type LoginFormValues = z.infer<typeof loginSchema>;
