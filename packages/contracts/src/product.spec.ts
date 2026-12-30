import { describe, expect, it } from 'vitest';
import {
  ProductAliasCreateRequestSchema,
  ProductBatchCreateRequestSchema,
  ProductCreateRequestSchema,
  ProductListQuerySchema,
  ProductUpdateRequestSchema,
} from './index.js';

// Corpo igual ao montado por productForm no web.
const webBody = {
  name: 'Arroz',
  category: 'grocery',
  unit: 'kg',
  minQuantity: 0,
  avgUnitPrice: null,
  repurchaseDays: null,
  notes: '',
};

describe('product contracts', () => {
  it('applies the legacy defaults', () => {
    expect(ProductCreateRequestSchema.parse({ name: 'Sal' })).toEqual({
      name: 'Sal',
      category: 'other',
      unit: 'un',
      minQuantity: 1,
    });
  });

  it('accepts the bodies sent by the web', () => {
    expect(ProductCreateRequestSchema.parse(webBody)).toEqual(webBody);
    expect(ProductUpdateRequestSchema.parse(webBody)).toEqual(webBody);
    expect(
      ProductBatchCreateRequestSchema.parse({ products: [webBody] }).products,
    ).toHaveLength(1);
  });

  it('rejects invalid products [CA-07, CA-10]', () => {
    for (const extra of [
      { category: 'grains' },
      { unit: 'ton' },
      { minQuantity: -1 },
      { repurchaseDays: 1.5 },
    ]) {
      expect(
        ProductCreateRequestSchema.safeParse({ name: 'Sal', ...extra }).success,
      ).toBe(false);
    }
    expect(ProductUpdateRequestSchema.safeParse({}).success).toBe(false);
    expect(
      ProductBatchCreateRequestSchema.safeParse({ products: [] }).success,
    ).toBe(false);
  });

  it('rejects a balance on create and update [022 CA-02]', () => {
    for (const quantity of [0, 3, null]) {
      const body = { name: 'Sal', quantity };
      for (const schema of [
        ProductCreateRequestSchema,
        ProductUpdateRequestSchema,
      ]) {
        expect(schema.safeParse(body).error?.issues[0]?.path).toEqual([
          'quantity',
        ]);
      }
      expect(
        ProductBatchCreateRequestSchema.safeParse({ products: [body] }).success,
      ).toBe(false);
    }
  });

  it('parses query strings [CA-05]', () => {
    expect(
      ProductListQuerySchema.parse({
        active: 'false',
        limit: '10',
        page: '2',
        search: '',
      }),
    ).toEqual({ active: false, limit: 10, search: '' });
    for (const limit of ['0', '101', '1.5', '', 'abc']) {
      expect(ProductListQuerySchema.safeParse({ limit }).success).toBe(false);
    }
    expect(ProductListQuerySchema.safeParse({ active: 'yes' }).success).toBe(
      false,
    );
  });

  it('trims aliases', () => {
    expect(ProductAliasCreateRequestSchema.parse({ alias: ' sabão ' })).toEqual(
      { alias: 'sabão' },
    );
    expect(
      ProductAliasCreateRequestSchema.safeParse({ alias: '  ' }).success,
    ).toBe(false);
  });
});
