import { describe, expect, it } from 'vitest';
import {
  listItem,
  newItem,
  stockProduct,
} from '../../../test/shopping-fixtures.js';
import { countItems, planAddition, sortItems } from './list-items.js';
import { planRestock, purchasedItems } from './list-sync.js';
import { estimateSpend } from './spend-estimate.js';
import { defaultGenerator, LowStockRule } from './suggestions/stock-rules.js';
import {
  missingSuggestions,
  SuggestionGenerator,
} from './suggestions/suggestion-rule.js';

const generator = defaultGenerator();

describe('suggestions', () => {
  it('applies the stock rules [CA-02]', () => {
    const result = generator.suggest([
      stockProduct({
        name: 'Leite',
        quantity: 1,
        minQuantity: 4,
        stockStatus: 'low',
      }),
      stockProduct({ name: 'Arroz' }),
      stockProduct({ name: 'Sal', minQuantity: 0 }),
      stockProduct({ name: 'Café', quantity: 9, stockStatus: 'ok' }),
    ]);
    expect(result).toMatchObject([
      {
        name: 'Arroz',
        suggestedQty: 3,
        origin: 'out_of_stock',
        priority: 'high',
      },
      { name: 'Leite', suggestedQty: 3, origin: 'low_stock' },
      { name: 'Sal', suggestedQty: 1 },
    ]);
  });

  it('accepts a new rule and keeps the highest priority', () => {
    const custom = new SuggestionGenerator([
      { suggest: () => ({ origin: 'ai', priority: 'low', quantity: 5 }) },
      new LowStockRule(),
    ]);
    expect(custom.suggestFor(stockProduct())?.origin).toBe('ai');
    expect(
      custom.suggestFor(stockProduct({ stockStatus: 'low' }))?.origin,
    ).toBe('low_stock');
  });

  it('skips what is already listed [CA-02]', () => {
    const listed = stockProduct({ name: 'Leite' });
    const all = generator.suggest([
      listed,
      stockProduct({ name: 'Feijão' }),
      stockProduct({ name: 'Sal' }),
    ]);
    expect(
      missingSuggestions(all, [
        { productId: listed.id, name: 'Outro' },
        { productId: null, name: 'feijao' },
      ]).map((s) => s.name),
    ).toEqual(['Sal']);
  });
});

describe('list items', () => {
  it('merges equal pending items [CA-03]', () => {
    const current = listItem({ name: 'Feijão' });
    const plan = planAddition(
      [current, listItem({ checked: true })],
      [
        newItem({ name: 'feijao ', priority: 'high', productId: 'p' }),
        newItem(),
        newItem({ name: 'ARROZ', suggestedQty: null }),
        newItem({ unit: 'un' }),
      ],
    );
    expect(plan.update).toMatchObject([
      { id: current.id, suggestedQty: 4, priority: 'high', productId: 'p' },
    ]);
    expect(plan.create).toMatchObject([
      { unit: 'kg', suggestedQty: 2 },
      { unit: 'un' },
    ]);
  });

  it('sorts and counts', () => {
    const items = [
      listItem({ name: 'c', checked: true, priority: 'high' }),
      listItem({ name: 'b' }),
      listItem({ name: 'a', priority: 'high' }),
    ];
    expect(sortItems(items).map((i) => i.name)).toEqual(['a', 'b', 'c']);
    expect(countItems(items)).toEqual({ total: 3, checked: 1, pending: 2 });
  });
});

describe('estimateSpend', () => {
  it('sums priced pending items [CA-06]', () => {
    const prices = new Map([['p1', 4.5]]);
    const result = estimateSpend(
      [
        listItem({ productId: 'p1' }),
        listItem({ productId: 'p1', checked: true }),
        listItem({ productId: 'p2' }),
        listItem({ productId: 'p2' }),
        listItem({ name: 'Sal' }),
        listItem({ name: 'Nada', suggestedQty: null }),
      ],
      prices,
    );
    expect(result).toMatchObject({
      estimatedTotal: 9,
      pricedItemCount: 1,
      unpricedItemCount: 3,
      isPartial: true,
      hasEstimate: true,
      unpricedItems: [{ canSetPrice: true }, { canSetPrice: false }],
    });
    expect(estimateSpend([], prices)).toMatchObject({
      hasEstimate: false,
      isPartial: false,
    });
  });
});

describe('list sync', () => {
  it('removes only items that existed at confirmation [CA-10]', () => {
    const linked = listItem({ productId: 'p', name: 'X' });
    const named = listItem({ name: 'feijão' });
    const later = listItem({ createdAt: new Date('2026-12-03T00:00:00Z') });
    expect(
      purchasedItems(
        [linked, named, later, listItem({ name: 'Sal' })],
        [
          { productId: 'p', name: 'Arroz' },
          { productId: null, name: 'Feijao' },
        ],
        new Date('2026-12-02T00:00:00Z'),
      ),
    ).toEqual([linked.id, named.id]);
  });

  it('refreshes suggestions from the current balance [CA-11]', () => {
    const a = stockProduct({ name: 'A' });
    const b = stockProduct({ name: 'B', stockStatus: 'ok' });
    const c = stockProduct({ name: 'C' });
    const stale = listItem({ productId: a.id, name: 'A', origin: 'low_stock' });
    const gone = listItem({ productId: b.id, name: 'B', origin: 'low_stock' });
    const plan = planRestock([stale, gone], [a, b, c], generator, true);
    expect(plan).toMatchObject({
      update: [{ id: stale.id, origin: 'out_of_stock', suggestedQty: 3 }],
      remove: [gone.id],
      create: [{ productId: c.id }],
    });
    expect(planRestock([], [c], generator, false).create).toEqual([]);
  });
});
