import { describe, expect, it } from 'vitest';
import { TextParseError } from '../../../domain/errors.js';
import { HeuristicTextParser } from './heuristic-text-parser.js';
import {
  heuristicItems,
  looksCollapsed,
  splitItemChunks,
  stripConsumePreamble,
} from './text-heuristics.js';

const spoken = '2 kg de arroz um leite 500 gramas de feijão';

describe('HeuristicTextParser', () => {
  const parser = new HeuristicTextParser();

  it('reads comma separated items [CA-01]', async () => {
    expect(await parser.parse('2kg arroz, 1 leite', 'add')).toMatchObject({
      action: 'add',
      parser: 'heuristic',
      items: [
        { name: 'Arroz', quantity: 2, unit: 'kg', category: 'grocery' },
        { name: 'Leite', quantity: 1, unit: 'un', category: 'dairy' },
      ],
    });
    expect(heuristicItems('2kg arroz, 1 leite, 500g feijão')).toHaveLength(3);
  });

  it('splits continuous dictated text [CA-01]', () => {
    expect(splitItemChunks(spoken)).toEqual([
      '2 kg de arroz',
      'um leite',
      '500 gramas de feijão',
    ]);
    expect(heuristicItems(spoken)).toMatchObject([
      { name: 'Arroz', quantity: 2, unit: 'kg' },
      { name: 'Leite', quantity: 1, unit: 'un' },
      { name: 'Feijão', quantity: 500, unit: 'g' },
    ]);
  });

  it('detects collapsed items [CA-02]', () => {
    expect(
      looksCollapsed({ name: 'Arroz Um Leite 500 Gramas De Feijão' }, [
        { name: 'Arroz' },
        { name: 'Leite' },
        { name: 'Feijão' },
      ]),
    ).toBe(true);
  });

  it('reads consumption text [CA-01]', async () => {
    expect(stripConsumePreamble('dê baixa em 1kg de arroz tipo 1')).toBe(
      '1kg de arroz tipo 1',
    );
    expect(stripConsumePreamble('Dar baixa em 2 litros de leite')).toBe(
      '2 litros de leite',
    );
    expect(stripConsumePreamble('usei 200g de queijo')).toBe('200g de queijo');
    expect(
      await parser.parse('dê baixa em 1kg de arroz tipo 1', 'consume'),
    ).toMatchObject({
      action: 'consume',
      items: [{ name: 'Arroz Tipo 1', quantity: 1, unit: 'kg' }],
    });
    expect(
      (await parser.parse('dê baixa em 1 leite', 'consume')).items,
    ).toHaveLength(1);
  });

  it('rejects text without items [CA-02]', async () => {
    await expect(parser.parse('a, b, c', 'add')).rejects.toThrow(
      'Não consegui identificar itens. Tente: "2kg arroz, 1 leite, 500g feijão"',
    );
    await expect(parser.parse('  a  ', 'add')).rejects.toThrow(TextParseError);
  });
});
