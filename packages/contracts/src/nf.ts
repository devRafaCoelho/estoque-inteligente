import { z } from 'zod';

export const NfCoverageStateSchema = z.object({
  code: z.string(),
  label: z.string(),
  hasAdapter: z.boolean(),
  portal: z.string(),
  notes: z.string(),
  requiresFullQr: z.boolean().optional(),
  inPriorityList: z.boolean(),
  enabled: z.boolean(),
});
export type NfCoverageState = z.infer<typeof NfCoverageStateSchema>;

export const NfCoverageResponseSchema = z.object({
  priorityStates: z.array(z.string()),
  supportedStates: z.array(z.string()),
  states: z.array(NfCoverageStateSchema),
});
export type NfCoverageResponse = z.infer<typeof NfCoverageResponseSchema>;

// O legado ajustava qualquer valor para o intervalo de 1 a 90 dias.
export const NfStatsQuerySchema = z.object({
  days: z
    .string()
    .optional()
    .transform((value) =>
      Math.min(90, Math.max(1, Math.trunc(Number(value)) || 7)),
    ),
});
export type NfStatsQuery = z.infer<typeof NfStatsQuerySchema>;

// Mantém os nomes em snake_case que o legado devolvia nesta rota.
export const NfStateStatsSchema = z.object({
  state_code: z.string(),
  total: z.number(),
  successes: z.number(),
  failures: z.number(),
});
export type NfStateStats = z.infer<typeof NfStateStatsSchema>;

export const NfStatsResponseSchema = z.object({
  days: z.number(),
  byState: z.array(NfStateStatsSchema),
});
export type NfStatsResponse = z.infer<typeof NfStatsResponseSchema>;
