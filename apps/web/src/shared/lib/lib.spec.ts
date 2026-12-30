import { describe, expect, it } from 'vitest';
import { categoryLabel } from './categoryLabels';
import {
  buildBrazilianStateOptions,
  buildCodeLabelOptions,
  resolveBrazilianStateLabel,
} from './entitySelectOptions';
import { parseOptionalNumber } from './formValidation';
import { formatMoney } from './money';
import { moneyToDisplay, parseMoneyInput } from './moneyInput';
import { resolveSafeInternalPath } from './resolveSafeInternalPath';
import { getStockStatusLabel } from './stockStatus';
import { formatQuantity, unitLabel } from './unitLabels';

// O Intl separa o símbolo da moeda com espaço não separável.
const normalizeSpaces = (text: string) => text.replace(/\s/g, ' ');

describe('resolveSafeInternalPath', () => {
  it('keeps internal paths', () => {
    expect(resolveSafeInternalPath('/produtos?status=low')).toBe(
      '/produtos?status=low',
    );
  });

  it.each([
    null,
    undefined,
    '',
    'produtos',
    'https://example.com',
    '//example.com',
    '/\\example.com',
    '/produtos\\lista',
  ])('falls back for %j', (path) => {
    expect(resolveSafeInternalPath(path)).toBe('/dashboard');
    expect(resolveSafeInternalPath(path, '/inicio')).toBe('/inicio');
  });
});

describe('money formatting', () => {
  it('formats BRL and treats missing values as zero', () => {
    expect(normalizeSpaces(formatMoney(1234.5))).toBe('R$ 1.234,50');
    expect(normalizeSpaces(formatMoney('10'))).toBe('R$ 10,00');
    expect(normalizeSpaces(formatMoney(null))).toBe('R$ 0,00');
    expect(normalizeSpaces(formatMoney(undefined))).toBe('R$ 0,00');
  });

  it('formats values for the money input', () => {
    expect(moneyToDisplay(1234.5)).toBe('1.234,50');
    expect(moneyToDisplay('')).toBe('');
    expect(moneyToDisplay(null)).toBe('');
    expect(moneyToDisplay('abc')).toBe('');
  });

  it('parses typed digits as cents', () => {
    expect(parseMoneyInput('1.234,50')).toBe(1234.5);
    expect(parseMoneyInput('abc')).toBe('');
    expect(parseMoneyInput(null)).toBe('');
  });
});

describe('labels and quantities', () => {
  it('formats quantities trimming trailing zeros', () => {
    expect(formatQuantity(2, 'un')).toBe('2 un');
    expect(formatQuantity(1.5, 'l')).toBe('1.5 L');
    expect(formatQuantity('0.1256', 'kg')).toBe('0.126 kg');
  });

  it('resolves category and unit labels', () => {
    expect(categoryLabel('dairy')).toBe('Laticínios');
    expect(categoryLabel(null)).toBe('Outros');
    expect(categoryLabel('legacy')).toBe('legacy');
    expect(unitLabel('box')).toBe('cx');
    expect(unitLabel(undefined)).toBe('un');
    expect(unitLabel('box', [{ code: 'box', label: 'caixa' }])).toBe('caixa');
  });

  it('resolves stock status labels', () => {
    expect(getStockStatusLabel('low')).toBe('Acabando');
    expect(getStockStatusLabel('unknown')).toBe('unknown');
  });

  it('builds select options and state labels', () => {
    expect(
      buildCodeLabelOptions([
        { code: 'a', label: 'A' },
        { code: 'b', name: 'B' },
        { code: 'c' },
      ]),
    ).toEqual([
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ]);
    expect(
      buildBrazilianStateOptions([{ code: 'SP', name: 'São Paulo' }]),
    ).toEqual([{ value: 'SP', label: 'SP - São Paulo' }]);
    expect(resolveBrazilianStateLabel('RJ')).toBe('RJ - Rio de Janeiro');
    expect(resolveBrazilianStateLabel(null)).toBe('—');
  });
});

describe('parseOptionalNumber', () => {
  it('returns the empty value for blank input', () => {
    expect(parseOptionalNumber('3')).toBe(3);
    expect(parseOptionalNumber('')).toBeUndefined();
    expect(parseOptionalNumber('', null)).toBeNull();
  });
});
