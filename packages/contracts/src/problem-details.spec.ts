import { describe, expect, it } from 'vitest';
import { FieldErrorSchema, ProblemDetailsSchema } from './index.js';

const problem = {
  type: 'urn:estoque-inteligente:problem:not-found',
  title: 'Não encontrado',
  status: 404,
  detail: 'Rota não encontrada',
  instance: '/api/missing',
};

describe('ProblemDetailsSchema', () => {
  it('accepts a problem with the required fields [CA-11]', () => {
    const result = ProblemDetailsSchema.safeParse(problem);

    expect(result).toMatchObject({ success: true, data: problem });
  });

  it.each(['detail', 'instance'])(
    'rejects a problem without %s [CA-11]',
    (field) => {
      const input = Object.fromEntries(
        Object.entries(problem).filter(([key]) => key !== field),
      );

      const result = ProblemDetailsSchema.safeParse(input);

      expect(result.success).toBe(false);
    },
  );

  it('accepts field errors and typed extensions [CA-09]', () => {
    const input = {
      ...problem,
      errors: [{ field: 'name', message: 'Campo obrigatório' }],
      code: 'NF_UNSUPPORTED',
      fallback: 'manual',
    };

    const result = ProblemDetailsSchema.safeParse(input);

    expect(result).toMatchObject({ success: true, data: input });
  });

  it('drops the legacy error fields', () => {
    const result = ProblemDetailsSchema.parse({
      ...problem,
      error: problem.detail,
      details: ['x'],
    });

    expect(result).toEqual(problem);
  });
});

describe('FieldErrorSchema', () => {
  it('rejects a field error without a message [CA-09]', () => {
    const result = FieldErrorSchema.safeParse({ field: 'name' });

    expect(result.success).toBe(false);
  });
});
