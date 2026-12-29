import { describe, expect, it } from 'vitest';
import {
  digitsOnly,
  displayName,
  emptyToNull,
  normalizeEmail,
  normalizeState,
  resolvePersonName,
  splitPersonName,
  textToTime,
  timeToText,
} from './normalize.js';

describe('account normalization', () => {
  it('splits a full name into first and last name [CA-01]', () => {
    expect(splitPersonName('  Ana  Maria Souza ')).toEqual({
      firstName: 'Ana',
      lastName: 'Maria Souza',
    });
    expect(splitPersonName('Ana')).toEqual({
      firstName: 'Ana',
      lastName: null,
    });
    expect(splitPersonName(' ')).toEqual({
      firstName: 'Usuário',
      lastName: null,
    });
  });

  it('prefers the separate first name', () => {
    expect(
      resolvePersonName({ firstName: 'Ana', lastName: '', name: 'Bia Lima' }),
    ).toEqual({ firstName: 'Ana', lastName: null });
    expect(displayName({ firstName: 'Ana', lastName: 'Souza' })).toBe(
      'Ana Souza',
    );
  });

  it('normalizes contact fields [CA-12]', () => {
    expect(normalizeEmail('ANA@Example.com')).toBe('ana@example.com');
    expect(digitsOnly('123.456.789-09')).toBe('12345678909');
    expect(digitsOnly('--')).toBeNull();
    expect(emptyToNull('')).toBeNull();
    expect(normalizeState('sp')).toBe('SP');
  });

  it('round-trips times', () => {
    expect(timeToText(textToTime('23:30'))).toBe('23:30');
  });
});
