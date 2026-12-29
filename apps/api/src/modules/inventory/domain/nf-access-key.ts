import { InvalidNfKeyError } from './errors.js';

const STATE_BY_IBGE: Record<string, string> = {
  '11': 'RO',
  '12': 'AC',
  '13': 'AM',
  '14': 'RR',
  '15': 'PA',
  '16': 'AP',
  '17': 'TO',
  '21': 'MA',
  '22': 'PI',
  '23': 'CE',
  '24': 'RN',
  '25': 'PB',
  '26': 'PE',
  '27': 'AL',
  '28': 'SE',
  '29': 'BA',
  '31': 'MG',
  '32': 'ES',
  '33': 'RJ',
  '35': 'SP',
  '41': 'PR',
  '42': 'SC',
  '43': 'RS',
  '50': 'MS',
  '51': 'MT',
  '52': 'GO',
  '53': 'DF',
};

const KEY_PARAMS = ['chNFe', 'chaveAcesso', 'chave', 'chNfe', 'p'];

const digitsOf = (value: string) => value.replace(/\D/g, '');

/** Dígito verificador (módulo 11) dos 43 primeiros dígitos. */
export function accessKeyCheckDigit(first43: string): number {
  let sum = 0;
  let weight = 2;
  for (let i = first43.length - 1; i >= 0; i -= 1) {
    sum += Number(first43[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const remainder = sum % 11;
  return remainder < 2 ? 0 : 11 - remainder;
}

function extractCandidate(text: string, url: URL | null): string {
  const digits = digitsOf(text);
  if (digits.length === 44) return digits;
  if (url) {
    for (const name of KEY_PARAMS) {
      const value = url.searchParams.get(name);
      if (!value) continue;
      const found = digitsOf(value.split('|')[0] ?? '');
      if (found.length >= 44) return found.slice(0, 44);
    }
  }
  return digits.slice(0, 44);
}

export interface NfQrInput {
  key: NfAccessKey;
  /** Endereço lido no QR, quando o conteúdo é uma URL. */
  qrContent: string | null;
}

/** Chave de acesso válida de uma NF-e (55) ou NFC-e (65). */
export class NfAccessKey {
  private constructor(
    readonly value: string,
    readonly stateCode: string,
    readonly model: '55' | '65',
  ) {
    Object.freeze(this);
  }

  static parse(raw: string): NfAccessKey {
    const key = digitsOf(raw);
    if (key.length !== 44) throw new InvalidNfKeyError('length');
    if (Number(key[43]) !== accessKeyCheckDigit(key.slice(0, 43))) {
      throw new InvalidNfKeyError('checkDigit');
    }
    const stateCode = STATE_BY_IBGE[key.slice(0, 2)];
    if (!stateCode) throw new InvalidNfKeyError('state');
    const model = key.slice(20, 22);
    if (model !== '55' && model !== '65') throw new InvalidNfKeyError('model');
    return new NfAccessKey(key, stateCode, model);
  }

  /** Lê o conteúdo de um QR Code ou uma chave colada. */
  static fromInput(input: {
    qrContent?: string | null;
    accessKey?: string | null;
  }): NfQrInput {
    const raw = (input.qrContent || input.accessKey || '').trim();
    if (!raw) throw new InvalidNfKeyError('empty');
    const url = URL.canParse(raw) ? new URL(raw) : null;
    const candidate = extractCandidate(raw, url);
    if (candidate.length !== 44) throw new InvalidNfKeyError('notFound');
    return { key: NfAccessKey.parse(candidate), qrContent: url?.href ?? null };
  }
}
