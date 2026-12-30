import { z } from 'zod';

export const FieldErrorSchema = z.object({
  field: z.string(),
  message: z.string(),
});
export type FieldError = z.infer<typeof FieldErrorSchema>;

/** Membros de extensão do Problem Details (ADR-0032). */
export const ProblemExtensionsSchema = z.object({
  code: z.string().optional(),
  reason: z.string().optional(),
  stateCode: z.string().optional(),
  supported: z.array(z.string()).optional(),
  consultaUrl: z.string().optional(),
  fallback: z.string().optional(),
  limit: z.number().optional(),
});
export type ProblemExtensions = z.infer<typeof ProblemExtensionsSchema>;

/** Corpo de erro no formato RFC 9457, com os campos de compatibilidade do ADR-0020. */
export const ProblemDetailsSchema = ProblemExtensionsSchema.extend({
  type: z.string(),
  title: z.string(),
  status: z.number().int().min(400).max(599),
  detail: z.string(),
  instance: z.string(),
  errors: z.array(FieldErrorSchema).optional(),
  // Compatibilidade com o web legado: igual a `detail`.
  error: z.string(),
  // Compatibilidade com o web legado: lista de mensagens ou objeto.
  details: z
    .union([z.array(z.string()), z.record(z.string(), z.unknown())])
    .optional(),
});
export type ProblemDetails = z.infer<typeof ProblemDetailsSchema>;
