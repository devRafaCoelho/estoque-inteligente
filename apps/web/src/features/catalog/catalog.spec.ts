import {
  IntakeCreateRequestSchema,
  ProductCreateRequestSchema,
  ProductUpdateRequestSchema,
  StockOutCreateRequestSchema,
} from '@estoque/contracts';
import { describe, expect, it, vi } from 'vitest';
import type { z } from 'zod';
import {
  buildCreateProductPayload,
  buildCreateProductsBatchPayload,
  buildUpdateProductPayload,
  toStagedProduct,
} from './lib/productForm';
import {
  consumeSchema,
  productSchema,
  type ProductFormValues,
} from './lib/productSchema';
import {
  consumeSourceFor,
  failedStagedItems,
  hasStagedQuantity,
  planConsumption,
  planInitialIntake,
  planMarkOut,
  planQuantityAdjustment,
  planRestock,
  resolveSuggestedConsume,
  roundQuantity,
  type DraftProduct,
} from './lib/stockDrafts';
import { createSubmissionLock } from './lib/submissionLock';

const RICE_ID = '11111111-1111-4111-8111-111111111111';
const MILK_ID = '22222222-2222-4222-8222-222222222222';

const rice: DraftProduct = {
  id: RICE_ID,
  name: 'Arroz',
  unit: 'kg',
  category: 'grocery',
  quantity: 0,
};
const milk: DraftProduct = {
  id: MILK_ID,
  name: 'Leite',
  unit: 'l',
  category: 'dairy',
  quantity: 0,
};

const form: ProductFormValues = {
  name: ' Arroz ',
  category: 'grocery',
  quantity: '2.5',
  unit: 'kg',
  minQuantity: '1',
  avgUnitPrice: 6.9,
  repurchaseDays: '14',
  notes: 'Integral',
};

const firstMessage = (schema: z.ZodType, value: unknown) =>
  schema.safeParse(value).error?.issues[0]?.message;

describe('product payloads', () => {
  it('omits quantity from create and batch payloads [CA-03]', () => {
    const [body] = buildCreateProductsBatchPayload([
      toStagedProduct('local', form),
    ]);
    expect(body).toEqual({
      name: 'Arroz',
      category: 'grocery',
      unit: 'kg',
      minQuantity: 1,
      avgUnitPrice: 6.9,
      repurchaseDays: 14,
      notes: 'Integral',
    });
    expect(buildCreateProductPayload(form)).not.toHaveProperty('quantity');
    expect(ProductCreateRequestSchema.safeParse(body).success).toBe(true);
  });

  it('omits quantity from the update payload [CA-03]', () => {
    const body = buildUpdateProductPayload({
      ...form,
      avgUnitPrice: '',
      repurchaseDays: '',
    });
    expect(body).not.toHaveProperty('quantity');
    expect(body).toMatchObject({ avgUnitPrice: null, repurchaseDays: null });
    expect(ProductUpdateRequestSchema.safeParse(body).success).toBe(true);
  });
});

describe('planInitialIntake', () => {
  it('drafts an unpriced intake for created products [CA-03]', () => {
    const draft = planInitialIntake([{ name: 'Arroz', quantity: 2 }], [rice]);
    expect(draft).toStrictEqual({
      items: [
        {
          productId: RICE_ID,
          name: 'Arroz',
          quantity: 2,
          unit: 'kg',
          category: 'grocery',
          matchedExisting: true,
        },
      ],
    });
    expect(IntakeCreateRequestSchema.safeParse(draft).success).toBe(true);
  });

  it('matches created products by normalized name [CA-03]', () => {
    const draft = planInitialIntake(
      [
        { name: '  ARROZ ', quantity: 3 },
        { name: 'leite', quantity: 5 },
      ],
      [milk, rice],
    );
    expect(draft?.items.map((i) => [i.productId, i.quantity])).toEqual([
      [MILK_ID, 5],
      [RICE_ID, 3],
    ]);
  });

  it('skips zero quantities and products that were not created [CA-03]', () => {
    const staged = [
      { name: 'Arroz', quantity: 0 },
      { name: 'Leite', quantity: 4 },
    ];
    expect(hasStagedQuantity(staged)).toBe(true);
    expect(planInitialIntake(staged, [rice])).toBeNull();
    expect(planInitialIntake(staged, [rice, milk])?.items).toHaveLength(1);
  });

  it('plans no draft when no quantity was given [CA-03]', () => {
    const staged = [{ name: 'Arroz', quantity: 0 }];
    expect(hasStagedQuantity(staged)).toBe(false);
    expect(planInitialIntake(staged, [rice])).toBeNull();
  });

  it('keeps only rejected items staged [CA-03]', () => {
    expect(failedStagedItems(['a', 'b', 'c'], [{ index: 1 }])).toEqual(['b']);
    expect(failedStagedItems(['a'], [])).toEqual([]);
  });
});

describe('consumption drafts', () => {
  it('uses the nudge source when opened from ?baixa=1 [CA-03]', () => {
    const source = consumeSourceFor(new URLSearchParams('baixa=1&qty=2'));
    const draft = planConsumption(rice, 2, source);
    expect(draft).toStrictEqual({
      source: 'nudge',
      items: [{ productId: RICE_ID, quantity: 2 }],
    });
    expect(StockOutCreateRequestSchema.safeParse(draft).success).toBe(true);
  });

  it('uses the manual source otherwise [CA-03]', () => {
    expect(consumeSourceFor(new URLSearchParams())).toBe('manual');
    expect(consumeSourceFor(new URLSearchParams('baixa=0'))).toBe('manual');
    expect(planConsumption(rice, 1).source).toBe('manual');
  });

  it('prefers the suggested quantity from the query [CA-03]', () => {
    const state = { suggestedQuantity: 3 };
    expect(resolveSuggestedConsume(new URLSearchParams('qty=2'), state)).toBe(
      2,
    );
    expect(resolveSuggestedConsume(new URLSearchParams(), state)).toBe(3);
    expect(resolveSuggestedConsume(new URLSearchParams(), null)).toBeNull();
    expect(resolveSuggestedConsume(new URLSearchParams(), 'x')).toBeNull();
  });

  it('drafts the whole balance when marking out [CA-03]', () => {
    expect(planMarkOut({ ...rice, quantity: 1.25 })).toStrictEqual({
      source: 'manual',
      items: [{ productId: RICE_ID, quantity: 1.25 }],
    });
    expect(planMarkOut(rice)).toBeNull();
  });
});

describe('planQuantityAdjustment', () => {
  const saved: DraftProduct = {
    ...rice,
    name: 'Arroz integral',
    unit: 'g',
    quantity: 2,
  };

  it('drafts an intake with the saved name and unit on increase [CA-03]', () => {
    expect(planQuantityAdjustment(saved, 5)).toStrictEqual({
      kind: 'intake',
      body: {
        items: [
          {
            productId: RICE_ID,
            name: 'Arroz integral',
            quantity: 3,
            unit: 'g',
            category: 'grocery',
            matchedExisting: true,
          },
        ],
      },
    });
  });

  it('drafts a stock-out on decrease [CA-03]', () => {
    expect(planQuantityAdjustment(saved, 0)).toStrictEqual({
      kind: 'stockOut',
      body: { source: 'manual', items: [{ productId: RICE_ID, quantity: 2 }] },
    });
  });

  it('rounds the difference to three decimals [CA-03]', () => {
    const up = planQuantityAdjustment({ ...saved, quantity: 0.1 }, 0.3);
    expect(up?.body.items[0].quantity).toBe(0.2);
    const down = planQuantityAdjustment({ ...saved, quantity: 0.3 }, 0.1);
    expect(down?.body.items[0].quantity).toBe(0.2);
    expect(roundQuantity(1.0005)).toBe(1.001);
    expect(roundQuantity(-1.0005)).toBe(-1.001);
  });

  it('plans nothing when the quantity did not change [CA-03]', () => {
    expect(planQuantityAdjustment(saved, 2)).toBeNull();
    expect(planQuantityAdjustment(saved, 2.0001)).toBeNull();
    expect(planQuantityAdjustment(saved, 4, 4)).toBeNull();
  });
});

describe('planRestock', () => {
  it('drafts an intake for an existing product [CA-04]', () => {
    expect(planRestock(rice, 2, 5.5)).toStrictEqual({
      items: [
        {
          productId: RICE_ID,
          name: 'Arroz',
          quantity: 2,
          unit: 'kg',
          category: 'grocery',
          matchedExisting: true,
          unitPrice: 5.5,
        },
      ],
    });
  });

  it('plans nothing without a positive quantity', () => {
    expect(planRestock(rice, 0)).toBeNull();
  });
});

describe('createSubmissionLock', () => {
  it('ignores a second submission while the first is running [CA-03]', async () => {
    const runExclusive = createSubmissionLock();
    let finish = () => {};
    const task = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    const first = runExclusive(task);
    await runExclusive(task);
    expect(task).toHaveBeenCalledTimes(1);
    finish();
    await first;

    await expect(
      runExclusive(() => Promise.reject(new Error('failed'))),
    ).rejects.toThrow('failed');
    const retry = vi.fn(() => Promise.resolve());
    await runExclusive(retry);
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

describe('catalog form schemas', () => {
  it('accepts valid values and keeps their input types [CA-03]', () => {
    expect(productSchema.parse(form)).toEqual(form);
    expect(
      productSchema.safeParse({
        ...form,
        quantity: '0',
        avgUnitPrice: null,
        repurchaseDays: '',
      }).success,
    ).toBe(true);
  });

  it.each<[Partial<ProductFormValues>, string]>([
    [{ name: ' ' }, 'Informe o nome'],
    [{ category: '' }, 'Informe a categoria'],
    [{ unit: '' }, 'Informe a unidade'],
    [{ quantity: '' }, 'Informe a quantidade'],
    [{ quantity: -1 }, 'Quantidade inválida'],
    [{ minQuantity: '' }, 'Informe a quantidade mínima'],
    [{ minQuantity: '-2' }, 'Quantidade mínima inválida'],
    [{ avgUnitPrice: -1 }, 'Preço inválido'],
    [{ repurchaseDays: '1.5' }, 'Use um número inteiro'],
    [{ repurchaseDays: 0 }, 'Informe ao menos 1 dia'],
  ])('rejects %o with "%s" [CA-03]', (override, message) => {
    expect(firstMessage(productSchema, { ...form, ...override })).toBe(message);
  });

  it('requires a positive consumption quantity [CA-03]', () => {
    expect(consumeSchema.parse({ quantity: '1.5' })).toEqual({
      quantity: '1.5',
    });
    expect(firstMessage(consumeSchema, { quantity: '' })).toBe(
      'Informe a quantidade',
    );
    expect(firstMessage(consumeSchema, { quantity: 0 })).toBe(
      'Informe uma quantidade maior que zero',
    );
  });
});
