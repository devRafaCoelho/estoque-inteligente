import { z } from 'zod';

// Mais permissivo que `z.email()`, para aceitar os endereços que o Joi aceitava.
const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;

export const EmailInputSchema = z
  .string()
  .regex(EMAIL, 'E-mail inválido')
  .meta({ format: 'email' });

/** Campo opcional que também aceita `null` e texto vazio. */
export const clearable = <T extends z.ZodType>(schema: T) =>
  z
    .union([schema, z.literal('')])
    .nullable()
    .optional();

/** Exige ao menos um campo conhecido num corpo de `PATCH`. */
export const atLeastOneField = <T extends z.ZodObject>(schema: T) =>
  schema.refine(
    (body) => Object.values(body).some((value) => value !== undefined),
    'Informe ao menos um campo',
  );
