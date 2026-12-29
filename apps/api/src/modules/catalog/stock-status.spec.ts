import { describe, expect, it } from 'vitest';
import { stockStatus } from './stock-status.js';

describe('stockStatus', () => {
  it.each([
    [0, 0, 'out'],
    [0, 2, 'out'],
    [1, 2, 'low'],
    [2, 2, 'low'],
    [2.5, 2, 'ok'],
  ])('classifies %d with minimum %d as %s [CA-02]', (qty, min, expected) => {
    expect(stockStatus(qty, min)).toBe(expected);
  });
});
