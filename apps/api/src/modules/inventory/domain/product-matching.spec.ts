import { describe, expect, it } from 'vitest';
import { canMatchBySimilarity, createMatcher } from './product-matching.js';

const c = (id: string, name: string, ...aliases: string[]) => ({
  id,
  name,
  aliases,
});

describe('product matching', () => {
  it('prefers an identical name over an identical alias [CA-11]', () => {
    const match = createMatcher([c('a', 'Leite', 'café'), c('b', 'Cafe')]);
    expect(match('CAFÉ')?.id).toBe('b');
  });

  it('prefers an identical alias over a partial name [CA-11]', () => {
    const match = createMatcher([
      c('a', 'Barra'),
      c('b', 'Sabonete', 'barra de banho'),
    ]);
    expect(match('barra de banho')?.id).toBe('b');
  });

  it('ignores quantity noise and accepts partial names [CA-11]', () => {
    const match = createMatcher([c('a', 'Arroz'), c('b', 'Feijão carioca')]);
    expect(match('1kg de arroz')?.id).toBe('a');
    expect(match('feijao preto')?.id).toBe('b');
    expect(match('detergente')).toBeNull();
  });

  it('skips similarity for very short texts [CA-11]', () => {
    expect(canMatchBySimilarity('sal')).toBe(false);
    expect(canMatchBySimilarity('sabonette')).toBe(true);
  });
});
