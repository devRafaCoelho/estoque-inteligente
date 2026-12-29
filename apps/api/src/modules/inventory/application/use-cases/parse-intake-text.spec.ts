import { describe, expect, it } from 'vitest';
import { intakeFakes } from '../../../../../test/inventory-fakes.js';
import { InvalidItemCountError } from '../../domain/errors.js';
import type { TextParser } from '../ports/text-parser.js';
import { ParseIntakeText } from './parse-intake-text.js';

function setup(names: string[]) {
  const f = intakeFakes();
  const calls: { open: boolean; hints: readonly string[] }[] = [];
  const parser: TextParser = {
    aiConfigured: true,
    parse: async (_text, action, hints = []) => {
      calls.push({ open: f.uow.open, hints });
      return {
        action,
        parser: 'gemini',
        items: names.map((name) => ({
          name,
          quantity: 1,
          unit: 'un',
          category: 'other',
          unitPrice: null,
          confidence: 0.9,
        })),
      };
    },
  };
  return {
    ...f,
    calls,
    parse: new ParseIntakeText(parser, f.catalog, f.drafter),
  };
}

describe('ParseIntakeText', () => {
  it('parses outside a transaction and matches items [CA-11] [CA-16]', async () => {
    const f = setup(['Arroz', 'Sabão']);
    const rice = f.catalog.add(f.scope, 'Arroz');

    const intake = (await f.parse.execute(f.scope, 'arroz, sabão')).snapshot();

    expect(f.calls).toEqual([{ open: false, hints: ['Arroz'] }]);
    expect(intake).toMatchObject({
      source: 'natural_language',
      rawInput: 'arroz, sabão',
      rawPayload: {
        parser: 'gemini',
        action: 'add',
        aiConfigured: true,
        via: 'intake_parse_text',
        modelItems: [{ name: 'Arroz' }, { name: 'Sabão' }],
      },
      items: [
        { productId: rice.id, matchedExisting: true },
        { productId: null, matchedExisting: false },
      ],
    });
  });

  it('records drafts proposed by the assistant [CA-10]', async () => {
    const f = setup(['Arroz']);
    const intake = await f.parse.execute(f.scope, 'comprei arroz', 'chat');
    expect(intake.snapshot()).toMatchObject({
      source: 'chat',
      rawPayload: { via: 'propose_intake' },
    });
  });

  it('rejects more than 200 items [CA-17]', async () => {
    const f = setup(Array.from({ length: 201 }, () => 'Arroz'));
    await expect(f.parse.execute(f.scope, 'muitos')).rejects.toThrow(
      InvalidItemCountError,
    );
    expect(f.intakes.rows.size).toBe(0);
  });
});
