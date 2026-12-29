import { describe, expect, it } from 'vitest';
import { FieldErrorSchema, ProblemDetailsSchema } from './index.js';

const problem = {
  type: 'urn:estoque-inteligente:problem:not-found',
  title: 'Não encontrado',
  status: 404,
  detail: 'Rota não encontrada',
  instance: '/api/missing',
  error: 'Rota não encontrada',
};

describe('ProblemDetailsSchema', () => {
  it('accepts a problem with the required fields [CA-11]', () => {
    const result = ProblemDetailsSchema.safeParse(problem);

    expect(result).toMatchObject({ success: true, data: problem });
  });

  it.each(['detail', 'error'])(
    'rejects a problem without %s [CA-11]',
    (field) => {
      const input = Object.fromEntries(
        Object.entries(problem).filter(([key]) => key !== field),
      );

      const result = ProblemDetailsSchema.safeParse(input);

      expect(result.success).toBe(false);
    },
  );

  it.each([
    { details: ['Campo obrigatório'] },
    { details: { code: 'NF_UNSUPPORTED', fallback: 'manual' } },
  ])('accepts details as $details [CA-09]', ({ details }) => {
    const input = {
      ...problem,
      errors: [{ field: 'name', message: 'Campo obrigatório' }],
      details,
    };

    const result = ProblemDetailsSchema.safeParse(input);

    expect(result).toMatchObject({ success: true, data: input });
  });
});

describe('FieldErrorSchema', () => {
  it('rejects a field error without a message [CA-09]', () => {
    const result = FieldErrorSchema.safeParse({ field: 'name' });

    expect(result.success).toBe(false);
  });
});
