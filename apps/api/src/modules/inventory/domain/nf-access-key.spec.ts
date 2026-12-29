import { describe, expect, it } from 'vitest';
import { InvalidNfKeyError } from './errors.js';
import { accessKeyCheckDigit, NfAccessKey } from './nf-access-key.js';

const SP_KEY = '35240114200166000187550010000000111000000113';
const withDigit = (first43: string) => first43 + accessKeyCheckDigit(first43);
const reasonOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    if (error instanceof InvalidNfKeyError) return error.reason;
    throw error;
  }
  return null;
};

describe('NfAccessKey', () => {
  it('reads state and model from the key [CA-06]', () => {
    expect(NfAccessKey.parse(SP_KEY)).toMatchObject({
      value: SP_KEY,
      stateCode: 'SP',
      model: '55',
    });
    expect(NfAccessKey.fromInput({ accessKey: SP_KEY }).qrContent).toBeNull();
  });

  it('extracts the key from a QR address [CA-06]', () => {
    const qr = `https://www.nfce.fazenda.sp.gov.br/qrcode?p=${SP_KEY}|2|1|1|ABC123`;
    const result = NfAccessKey.fromInput({ qrContent: qr });
    expect(result.key.value).toBe(SP_KEY);
    expect(result.qrContent).toBe(new URL(qr).href);
  });

  it('reports why a key was refused [CA-07]', () => {
    const base = SP_KEY.slice(0, 43);
    expect(reasonOf(() => NfAccessKey.fromInput({ qrContent: ' ' }))).toBe(
      'empty',
    );
    expect(reasonOf(() => NfAccessKey.fromInput({ accessKey: '123' }))).toBe(
      'notFound',
    );
    expect(reasonOf(() => NfAccessKey.parse('123'))).toBe('length');
    expect(reasonOf(() => NfAccessKey.parse(`${base}4`))).toBe('checkDigit');
    expect(
      reasonOf(() => NfAccessKey.parse(withDigit(`99${base.slice(2)}`))),
    ).toBe('state');
    expect(
      reasonOf(() =>
        NfAccessKey.parse(withDigit(`${base.slice(0, 20)}57${base.slice(22)}`)),
      ),
    ).toBe('model');
  });
});
