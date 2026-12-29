import { describe, expect, it } from 'vitest';
import { requestHash } from './request-hash.js';

const base = {
  method: 'POST',
  path: '/a',
  body: { x: 1, y: [{ a: 1, b: 2 }] },
};

describe('requestHash', () => {
  it('ignores key order', () => {
    const other = { y: [{ b: 2, a: 1 }], x: 1, z: undefined };
    expect(requestHash({ ...base, body: other })).toBe(requestHash(base));
    expect(requestHash(base)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('changes with method, path and content', () => {
    for (const change of [
      { method: 'PUT' },
      { path: '/b' },
      { body: { ...base.body, x: 2 } },
    ]) {
      expect(requestHash({ ...base, ...change })).not.toBe(requestHash(base));
    }
    expect(requestHash({ ...base, body: [1, 2] })).not.toBe(
      requestHash({ ...base, body: [2, 1] }),
    );
  });
});
