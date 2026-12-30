import { describe, expect, it } from 'vitest';
import { getInitials, isPathActive } from './headerUtils';

describe('getInitials', () => {
  it('uses the first and last names', () => {
    expect(getInitials(' ana maria souza ')).toBe('AS');
  });

  it('uses two letters of a single name', () => {
    expect(getInitials('ana')).toBe('AN');
  });

  it('returns an empty string without a name', () => {
    expect(getInitials()).toBe('');
  });
});

describe('isPathActive', () => {
  it('matches the dashboard only exactly', () => {
    expect(isPathActive('/dashboard', '/dashboard')).toBe(true);
    expect(isPathActive('/dashboard/x', '/dashboard')).toBe(false);
  });

  it('keeps product creation out of the stock item', () => {
    expect(isPathActive('/produtos/123', '/produtos')).toBe(true);
    expect(isPathActive('/produtos/novo', '/produtos')).toBe(false);
  });

  it('matches nested paths', () => {
    expect(isPathActive('/entrada/1/preview', '/entrada')).toBe(true);
    expect(isPathActive('/entradas', '/entrada')).toBe(false);
  });
});
