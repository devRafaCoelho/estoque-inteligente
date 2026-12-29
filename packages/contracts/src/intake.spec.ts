import { describe, expect, it } from 'vitest';
import {
  IntakeListQuerySchema,
  IntakeParseNfRequestSchema,
  IntakeResponseSchema,
  IntakeUpdateRequestSchema,
} from './intake.js';
import { NfStatsQuerySchema } from './nf.js';

const id = '3f1c2b8e-5d4a-4c6b-9e7f-1a2b3c4d5e6f';
const item = { name: 'Arroz', quantity: 2, unit: 'kg' };

describe('intake contracts', () => {
  it('accepts the body sent by the legacy web [CA-13]', () => {
    const body = {
      storeName: null,
      items: [
        {
          ...item,
          id,
          productId: null,
          category: 'grocery',
          unitPrice: null,
          excluded: false,
          confidence: 0.9,
          matchedExisting: false,
          sortOrder: 0,
        },
      ],
    };
    expect(IntakeUpdateRequestSchema.parse(body)).toEqual(body);
  });

  it('limits the number of items and the quantity [CA-17]', () => {
    const ok = (items: object[]) =>
      IntakeUpdateRequestSchema.safeParse({ items }).success;
    expect(ok(Array(200).fill(item))).toBe(true);
    expect(ok(Array(201).fill(item))).toBe(false);
    expect(ok([])).toBe(false);
    expect(ok([{ ...item, quantity: 0.0001 }])).toBe(false);
  });

  it('applies the listing defaults [CA-12]', () => {
    expect(IntakeListQuerySchema.parse({})).toEqual({
      status: 'draft',
      limit: 20,
    });
    expect(IntakeListQuerySchema.parse({ limit: '10' }).limit).toBe(10);
    expect(IntakeListQuerySchema.safeParse({ limit: '51' }).success).toBe(
      false,
    );
  });

  it('requires a QR or an access key [CA-18]', () => {
    expect(IntakeParseNfRequestSchema.safeParse({}).success).toBe(false);
    expect(
      IntakeParseNfRequestSchema.safeParse({ accessKey: '1', stateCode: 'sp' })
        .success,
    ).toBe(true);
  });

  it('never returns a stored image [CA-18]', () => {
    const intake = {
      id,
      source: 'manual',
      status: 'draft',
      rawInput: null,
      stateCode: null,
      mediaUrl: null,
      storeName: null,
      errorMessage: null,
      parser: null,
      confirmedAt: null,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      items: [],
    };
    expect(IntakeResponseSchema.safeParse({ intake }).success).toBe(true);
    expect(
      IntakeResponseSchema.safeParse({ intake: { ...intake, mediaUrl: 'x' } })
        .success,
    ).toBe(false);
  });

  it('clamps the stats window [CA-15]', () => {
    expect(NfStatsQuerySchema.parse({}).days).toBe(7);
    expect(NfStatsQuerySchema.parse({ days: '500' }).days).toBe(90);
    expect(NfStatsQuerySchema.parse({ days: 'abc' }).days).toBe(7);
  });
});
