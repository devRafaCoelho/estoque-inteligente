import { describe, expect, it } from 'vitest';
import { createIdempotencyKeys } from './idempotency';

describe('createIdempotencyKeys', () => {
  it('reuses the key for the same content [CA-02]', () => {
    const keys = createIdempotencyKeys();
    expect(keys.keyFor('a', { n: 1 })).toBe(keys.keyFor('a', { n: 1 }));
  });

  it('changes the key when content or operation changes [CA-02]', () => {
    const keys = createIdempotencyKeys();
    const first = keys.keyFor('a', { n: 1 });
    expect(keys.keyFor('b', { n: 1 })).not.toBe(first);
    expect(keys.keyFor('a', { n: 2 })).not.toBe(first);
  });
});
