import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { decodeCursor, encodeCursor, toPage } from './cursor.js';

const Position = z.object({ n: z.number() });

describe('cursor', () => {
  it('round-trips a position', () => {
    expect(decodeCursor(encodeCursor({ n: 3 }), Position)).toEqual({ n: 3 });
  });

  it.each(['!!!', 'abc', encodeCursor({ n: 'x' })])(
    'rejects the invalid cursor %s [CA-05]',
    (cursor) => {
      expect(decodeCursor(cursor, Position)).toBeNull();
    },
  );

  it('splits a page and points to the next one [CA-05]', () => {
    const page = toPage([1, 2, 3], 2, (n) => ({ n }));

    expect(page.items).toEqual([1, 2]);
    expect(decodeCursor(page.nextCursor ?? '', Position)).toEqual({ n: 2 });
    expect(toPage([1, 2], 2, (n) => ({ n })).nextCursor).toBeNull();
  });
});
