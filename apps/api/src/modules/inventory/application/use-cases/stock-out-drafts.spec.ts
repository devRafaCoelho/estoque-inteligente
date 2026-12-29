import { describe, expect, it } from 'vitest';
import {
  stockOutFakes,
  textParserOf,
} from '../../../../../test/inventory-fakes.js';
import {
  InvalidDraftStatusError,
  NoMatchingProductsError,
  StockOutNotDraftError,
  StockOutNotFoundError,
  StockProductNotFoundError,
} from '../../domain/errors.js';
import { Quantity } from '../../domain/quantity.js';
import { inventoryScope } from '../../domain/scope.js';
import { ParseStockOutText } from './parse-stock-out-text.js';

const other = inventoryScope('other', 'other-home');

function setup(parsed: [string, number][] = []) {
  const f = stockOutFakes();
  const parser = textParserOf(parsed);
  const parse = new ParseStockOutText(
    parser,
    f.catalog,
    f.catalog,
    f.ledger,
    f.stockOutDrafter,
  );
  return { ...f, parser, parse };
}

describe('stock-out drafts', () => {
  it('drafts from text against the real balance [CA-01]', async () => {
    const f = setup([
      ['Leite', 3],
      ['Xilofone', 1],
    ]);
    const milk = f.product('Leite', 2);

    const draft = (await f.parse.execute(f.scope, '3 leite')).snapshot();

    expect(f.parser.intents).toEqual(['consume']);
    expect(draft).toMatchObject({
      source: 'natural_language',
      status: 'draft',
      rawPayload: { matchedCount: 1, unmatchedCount: 1 },
      items: [{ productId: milk, warning: 'exceeds_stock' }],
    });
    expect(draft.items[0]?.availableQty?.value).toBe(2);
    expect(f.ledger.balanceOf(milk)).toBe(2);
    expect(f.logger.events).toEqual([
      {
        event: 'stockOutDrafted',
        source: 'natural_language',
        parser: 'gemini',
        itemCount: 1,
        discardedCount: 1,
      },
    ]);
  });

  it('refuses text without known products [CA-02]', async () => {
    const f = setup([['Xilofone', 1]]);
    f.product('Leite', 2);
    await expect(f.parse.execute(f.scope, 'xilofone')).rejects.toThrow(
      NoMatchingProductsError,
    );
    expect(f.stockOuts.rows.size).toBe(0);
  });

  it('fills omitted quantities [CA-04]', async () => {
    const f = setup();
    const usual = f.product('Leite', 10);
    const fresh = f.product('Arroz', 5, 'kg');
    f.usual(usual, 2);

    const draft = await f.createDraft.execute(f.scope, {
      source: 'nudge',
      items: [
        { productId: usual },
        { productId: fresh },
        { productId: fresh, quantity: 0.5 },
      ],
    });

    expect(draft.items.map((i) => [i.name, i.quantity.value])).toEqual([
      ['Leite', 2],
      ['Arroz', 1],
      ['Arroz', 0.5],
    ]);
    expect(draft.items[1]?.quantity.unit).toBe('kg');
    await expect(
      f.createDraft.execute(other, {
        source: 'manual',
        items: [{ productId: usual }],
      }),
    ).rejects.toThrow(StockProductNotFoundError);
  });

  it('lists, edits, cancels and clears [CA-06] [CA-07] [CA-08]', async () => {
    const f = setup();
    const milk = f.product('Leite', 2);
    const foreign = f.product('Leite', 2, 'un', other);
    const open = () =>
      f.createDraft.execute(f.scope, {
        source: 'manual',
        items: [{ productId: milk }],
      });
    const { id } = await open();
    await open();
    const item = {
      productId: milk,
      name: 'Leite',
      quantity: Quantity.of(5, 'un'),
    };

    expect(
      (await f.listOuts.execute(f.scope, { limit: 10 })).stockOuts,
    ).toHaveLength(2);
    await expect(
      f.listOuts.execute(f.scope, { status: 'x', limit: 10 }),
    ).rejects.toThrow(InvalidDraftStatusError);
    await expect(f.getOut.execute(other, id)).rejects.toThrow(
      StockOutNotFoundError,
    );

    const edited = await f.updateOut.execute(f.scope, id, [item]);
    expect(edited.items[0]?.warning).toBe('exceeds_stock');
    await expect(
      f.updateOut.execute(f.scope, id, [{ ...item, productId: foreign }]),
    ).rejects.toThrow(StockProductNotFoundError);

    expect((await f.cancelOut.execute(f.scope, id)).status).toBe('cancelled');
    await expect(f.updateOut.execute(f.scope, id, [item])).rejects.toThrow(
      StockOutNotDraftError,
    );
    expect(await f.clearOuts.execute(f.scope)).toBe(1);
  });
});
