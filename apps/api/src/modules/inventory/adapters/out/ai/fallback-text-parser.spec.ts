import { describe, expect, it } from 'vitest';
import { completion, fakeAi } from '../../../../../../test/fake-ai.js';
import { RecordingLogger } from '../../../../../../test/inventory-fakes.js';
import { TextParseError } from '../../../domain/errors.js';
import { FallbackTextParser } from './fallback-text-parser.js';
import { GeminiTextParser } from './gemini-text-parser.js';
import { HeuristicTextParser } from './heuristic-text-parser.js';

function setup(fetcher: typeof fetch) {
  const logger = new RecordingLogger();
  const parser = new FallbackTextParser(
    new GeminiTextParser(fakeAi(fetcher)),
    new HeuristicTextParser(),
    logger,
  );
  return { logger, parser };
}
const items = (...names: string[]) =>
  setup(async () =>
    completion({ items: names.map((name) => ({ name, quantity: 1 })) }),
  );

describe('FallbackTextParser', () => {
  it('prefers a valid AI answer [CA-02]', async () => {
    const { parser, logger } = items('Arroz', 'Leite');
    expect((await parser.parse('2kg arroz, 1 leite', 'add')).parser).toBe(
      'gemini',
    );
    expect(logger.events).toEqual([]);
  });

  it('falls back when the AI collapses items [CA-02]', async () => {
    const { parser, logger } = items('Arroz e Leite');
    const result = await parser.parse('2kg arroz, 1 leite', 'add');
    expect(result.parser).toBe('heuristic');
    expect(result.items).toHaveLength(2);
    expect(logger.events).toEqual([
      { event: 'parseFallback', reason: 'collapsed' },
    ]);
  });

  it('falls back on failure logging only the reason [CA-02] [CA-16]', async () => {
    const { parser, logger } = setup(
      async () => new Response('segredo', { status: 500 }),
    );
    expect((await parser.parse('2kg arroz', 'add')).parser).toBe('heuristic');
    expect(logger.events).toEqual([
      { event: 'parseFallback', reason: 'failed' },
    ]);
    await expect(parser.parse('a, b, c', 'add')).rejects.toThrow(
      TextParseError,
    );
  });

  it('falls back on an empty answer [CA-02]', async () => {
    const { parser, logger } = items();
    expect((await parser.parse('2kg arroz', 'add')).parser).toBe('heuristic');
    expect(logger.events).toEqual([
      { event: 'parseFallback', reason: 'empty' },
    ]);
  });
});
