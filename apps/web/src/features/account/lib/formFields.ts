import { z } from 'zod';

interface FieldMessages {
  required: string;
  invalid?: string;
  tooLong?: string;
}

function ruleField(
  rule: z.ZodType,
  { required, invalid = required, tooLong = invalid }: FieldMessages,
  normalize: (value: string) => string,
) {
  return z.string().superRefine((value, ctx) => {
    const checked = normalize(value);
    if (!checked) {
      ctx.addIssue({ code: 'custom', message: required });
      return;
    }
    const result = rule.safeParse(checked);
    if (result.success) return;
    const isTooLong = result.error.issues.some((i) => i.code === 'too_big');
    ctx.addIssue({
      code: 'custom',
      message: isTooLong ? tooLong : invalid,
    });
  });
}

/** Texto obrigatório, mesmo quando o contrato aceita vazio. */
export const requiredField = (rule: z.ZodType, messages: FieldMessages) =>
  ruleField(rule, messages, (value) => value.trim());

export const emailField = (rule: z.ZodType) =>
  requiredField(rule, {
    required: 'Informe o e-mail',
    invalid: 'E-mail inválido',
  });

export const firstNameField = (rule: z.ZodType) =>
  requiredField(rule, {
    required: 'Informe o nome',
    invalid: 'Nome muito curto',
    tooLong: 'Nome muito longo',
  });

export const lastNameField = (rule: z.ZodType) =>
  requiredField(rule, {
    required: 'Informe o sobrenome',
    tooLong: 'Sobrenome muito longo',
  });

/** Senhas são validadas sem remover espaços, como serão enviadas. */
export const passwordField = (rule: z.ZodType, required: string) =>
  ruleField(
    rule,
    {
      required,
      invalid: 'Mínimo 8 caracteres',
      tooLong: 'Máximo 128 caracteres',
    },
    (value) => value,
  );

export const confirmationField = (required: string) =>
  z.string().min(1, required);

export const PASSWORDS_MISMATCH = {
  message: 'As senhas não coincidem',
  path: ['confirmPassword'],
};
