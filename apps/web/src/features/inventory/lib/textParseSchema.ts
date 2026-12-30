import { IntakeParseTextRequestSchema } from '@estoque/contracts';
import { z } from 'zod';
import { textField } from '../../../shared/lib/form';

const rule = IntakeParseTextRequestSchema.shape.text;

const violates = (value: string, code: 'too_small' | 'too_big') =>
  rule.safeParse(value).error?.issues.some((issue) => issue.code === code) ??
  false;

// Cada limite do contrato tem a sua mensagem.
export const textParseSchema = z.object({
  text: textField(
    z.string().refine((value) => !violates(value, 'too_small')),
    'Descreva o que comprou (mín. 3 caracteres)',
  ).pipe(
    textField(
      z.string().refine((value) => !violates(value, 'too_big')),
      'Texto muito longo',
    ),
  ),
});

export type TextParseForm = z.infer<typeof textParseSchema>;
