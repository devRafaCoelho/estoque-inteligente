import fs from 'node:fs';
import type { FetchLike } from '../src/modules/inventory/adapters/out/nf/portal-client.js';
import { accessKeyCheckDigit } from '../src/modules/inventory/domain/nf-access-key.js';

const IBGE = { SP: '35', MG: '31', BA: '29', RJ: '33', PR: '41', AM: '13' };
export type FakeState = keyof typeof IBGE;

export function nfKey(state: FakeState): string {
  const base = `${IBGE[state]}24011420016600018765001000000011100000011`;
  return base + accessKeyCheckDigit(base);
}

export const nfQr = (state: FakeState, base: string) =>
  `${base}?p=${nfKey(state)}|2|1|1|ABCDEF`;

export const NF_SAMPLES = [
  {
    state: 'SP',
    qr: nfQr('SP', 'https://www.nfce.fazenda.sp.gov.br/qrcode'),
    store: 'Mercado Paulista',
  },
  {
    state: 'MG',
    qr: nfQr(
      'MG',
      'https://portalsped.fazenda.mg.gov.br/portalnfce/sistema/qrcode.xhtml',
    ),
    store: 'Empório Mineiro',
  },
  {
    state: 'BA',
    qr: nfQr('BA', 'http://nfe.sefaz.ba.gov.br/servicos/nfce/qrcode.aspx'),
    store: 'Mercado Baiano',
  },
  {
    state: 'RJ',
    qr: nfQr('RJ', 'https://consultadfe.fazenda.rj.gov.br/consultaNFCe/QRCode'),
    store: 'Mercado Carioca',
  },
  {
    state: 'PR',
    qr: nfQr('PR', 'http://www.fazenda.pr.gov.br/nfce/qrcode'),
    store: 'Mercado Paranaense',
  },
] as const;

const fixture = (name: string) =>
  fs.readFileSync(
    new URL(`./fixtures/nf/${name}.html`, import.meta.url),
    'utf8',
  );

/** Simula os portais das cinco UFs com páginas de exemplo. */
export const fakePortals: FetchLike = async (url, init) => {
  const { hostname, pathname } = new URL(url);
  const state = /\.([a-z]{2})\.gov\.br$/.exec(hostname)?.[1] ?? '';
  const body = typeof init.body === 'string' ? init.body : '';
  if (state === 'ba') {
    if (body.includes('btn_aba_produtos')) return new Response(fixture('ba'));
    return new Response(fixture(body ? 'ba-tabs' : 'ba-start'));
  }
  if (state === 'rj' && pathname !== '/content') {
    return new Response(fixture('rj-frame'));
  }
  return new Response(fixture(state));
};
