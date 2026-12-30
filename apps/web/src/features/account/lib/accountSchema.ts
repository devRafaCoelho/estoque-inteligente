import {
  PasswordChangeRequestSchema,
  UserUpdateRequestSchema,
} from '@estoque/contracts';
import { z } from 'zod';
import { textField } from '../../../shared/lib/form';
import {
  confirmationField,
  firstNameField,
  lastNameField,
  passwordField,
  PASSWORDS_MISMATCH,
} from './formFields';

const rules = UserUpdateRequestSchema.shape;
const passwordRules = PasswordChangeRequestSchema.shape;

const optionalText = (rule: z.ZodType) => textField(rule, 'Texto muito longo');

export const accountSchema = z.object({
  firstName: firstNameField(rules.firstName),
  lastName: lastNameField(rules.lastName),
  phone: textField(rules.phone, 'Telefone inválido'),
  cpf: textField(rules.cpf, 'CPF deve ter 11 dígitos'),
  zipCode: textField(rules.zipCode, 'CEP deve ter 8 dígitos'),
  street: optionalText(rules.street),
  streetNumber: optionalText(rules.streetNumber),
  complement: optionalText(rules.complement),
  neighborhood: optionalText(rules.neighborhood),
  city: optionalText(rules.city),
  defaultState: textField(rules.defaultState, 'Selecione a UF'),
});
export type AccountFormValues = z.infer<typeof accountSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: textField(
      passwordRules.currentPassword,
      'Senha atual inválida',
    ),
    newPassword: passwordField(
      passwordRules.newPassword,
      'Informe a nova senha',
    ),
    confirmPassword: confirmationField('Confirme a senha'),
  })
  .refine((v) => v.confirmPassword === v.newPassword, PASSWORDS_MISMATCH);
export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;
