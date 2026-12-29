import { describe, expect, expectTypeOf, it } from 'vitest';
import { HealthResponseSchema, type HealthResponse } from './index.js';

describe('HealthResponseSchema', () => {
  it('accepts a healthy response [CA-04]', () => {
    const input = { status: 'ok' };

    const result = HealthResponseSchema.safeParse(input);

    expect(result).toMatchObject({ success: true, data: input });
  });

  it.each([{ status: 'down' }, {}])(
    'rejects the invalid response %j [CA-04]',
    (input) => {
      const result = HealthResponseSchema.safeParse(input);

      expect(result.success).toBe(false);
    },
  );

  it('infers the response type', () => {
    expectTypeOf<HealthResponse>().toEqualTypeOf<{ status: 'ok' }>();
  });
});
