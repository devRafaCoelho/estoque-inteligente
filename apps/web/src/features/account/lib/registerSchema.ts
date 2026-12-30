import { RegisterRequestSchema } from '@estoque/contracts';
import { z } from 'zod';
import {
  confirmationField,
  emailField,
  firstNameField,
  lastNameField,
  passwordField,
  PASSWORDS_MISMATCH,
  requiredField,
} from './formFields';

const rules = RegisterRequestSchema.shape;

export const registerDadosSchema = z.object({
  firstName: firstNameField(rules.firstName),
  lastName: lastNameField(rules.lastName),
  defaultState: requiredField(rules.defaultState, {
    required: 'Selecione a UF',
  }),
});

const accessFields = {
  email: emailField(rules.email),
  password: passwordField(rules.password, 'Informe a senha'),
  confirmPassword: confirmationField('Confirme a senha'),
};

const passwordsMatch = (v: { password: string; confirmPassword: string }) =>
  v.confirmPassword === v.password;

export const registerAcessoSchema = z
  .object(accessFields)
  .refine(passwordsMatch, PASSWORDS_MISMATCH);

export const registerSchemas = [
  registerDadosSchema,
  registerAcessoSchema,
  z.object({}),
];

export const registerSchema = z
  .object({ ...registerDadosSchema.shape, ...accessFields })
  .refine(passwordsMatch, PASSWORDS_MISMATCH);
export type RegisterFormValues = z.infer<typeof registerSchema>;
