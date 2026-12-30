import { describe, expect, it } from 'vitest';
import { textParserOf } from '../../../../../test/inventory-fakes.js';
import { DailyRateLimiter } from '../../../../shared/rate-limit/daily-rate-limiter.js';
import { HeuristicTextParser } from '../out/ai/heuristic-text-parser.js';
import { ItemTextReader } from './item-text-reader.js';

describe('ItemTextReader', () => {
  const heuristic = new HeuristicTextParser();

  it('falls back to heuristics when the quota is over [CA-14]', async () => {
    const reader = new ItemTextReader(
      textParserOf([['Da IA', 1]]),
      heuristic,
      new DailyRateLimiter({ parse: 1 }),
    );
    expect(await reader.read('u', '2kg arroz')).toEqual([
      { name: 'Da IA', quantity: 1, unit: 'un' },
    ]);
    expect(await reader.read('u', '2kg arroz')).toMatchObject([
      { quantity: 2, unit: 'kg' },
    ]);
  });

  it('returns nothing for unreadable text', async () => {
    const reader = new ItemTextReader(
      heuristic,
      heuristic,
      new DailyRateLimiter({}),
    );
    expect(await reader.read('u', 'a')).toEqual([]);
  });
});
