import { describe, expect, it, vi } from 'vitest';
import {
  fakePortals,
  NF_SAMPLES,
  nfKey,
  nfQr,
} from '../../../../../../test/fake-nf.js';
import { NfAccessKey } from '../../../domain/nf-access-key.js';
import { BaNfCollector } from './ba-nf-collector.js';
import { portalCollectors } from './nf-collectors.js';
import { normalizeNfUnit, parseNumber } from './nf-html-parser.js';
import type { FetchLike } from './portal-client.js';
import { PrNfCollector } from './pr-nf-collector.js';
import { RjNfCollector } from './rj-nf-collector.js';
import { SpNfCollector } from './sp-nf-collector.js';

const page =
  (html: string): FetchLike =>
  async () =>
    new Response(html);
const byKey = (state: 'SP' | 'BA' | 'RJ' | 'PR') =>
  NfAccessKey.fromInput({ accessKey: nfKey(state) });
const baQr = NfAccessKey.fromInput({
  qrContent: nfQr('BA', 'http://nfe.sefaz.ba.gov.br/servicos/nfce/qrcode.aspx'),
});

describe('NF collectors', () => {
  it.each(NF_SAMPLES)('reads the $state sample [CA-06]', async (sample) => {
    const collector = portalCollectors(fakePortals).find(
      (c) => c.info.code === sample.state,
    );
    const result = await collector?.collect(
      NfAccessKey.fromInput({ qrContent: sample.qr }),
    );
    expect(result).toMatchObject({
      collector: sample.state,
      storeName: sample.store,
      items: [
        { name: 'ARROZ TIPO 1', quantity: 2, unit: 'pack', unitPrice: 6.5 },
        { name: 'LEITE INTEGRAL', quantity: 1, unit: 'box', unitPrice: 54 },
      ],
    });
  });

  it('parses numbers and units [CA-06]', () => {
    expect(parseNumber('R$ 1.234,56')).toBe(1234.56);
    expect(parseNumber('-')).toBeNull();
    expect([normalizeNfUnit('PCT'), normalizeNfUnit('CX')]).toEqual([
      'pack',
      'box',
    ]);
  });

  it('builds default addresses and ignores foreign ones [CA-08]', () => {
    expect(new RjNfCollector().urlFor(byKey('RJ'))).toContain(
      'consultadfe.fazenda.rj.gov.br/consultaNFCe/QRCode',
    );
    expect(new PrNfCollector().urlFor(byKey('PR'))).toContain(
      'fazenda.pr.gov.br/nfce/qrcode',
    );
    const foreign = NfAccessKey.fromInput({
      qrContent: nfQr('SP', 'https://evil.test/nfce.fazenda.sp.gov.br'),
    });
    expect(new URL(new SpNfCollector().urlFor(foreign)).hostname).toBe(
      'www.nfce.fazenda.sp.gov.br',
    );
  });

  it.each([
    ['<div class="g-recaptcha"></div>', 'nf_captcha'],
    ['<p>vazio</p>', 'nf_empty_items'],
    ['<iframe src="https://evil.test/x"></iframe>', 'nf_fetch_failed'],
  ])('maps page %s [CA-07] [CA-08]', async (html, code) => {
    await expect(
      new SpNfCollector(page(html)).collect(byKey('SP')),
    ).rejects.toMatchObject({ code });
  });

  it('requires the full QR in Bahia [CA-07] [CA-08]', async () => {
    const fetcher = vi.fn<FetchLike>();
    const collector = new BaNfCollector(fetcher);
    await expect(collector.collect(byKey('BA'))).rejects.toMatchObject({
      code: 'nf_ba_qr_required',
    });
    await expect(
      collector.collect(
        NfAccessKey.fromInput({
          qrContent: nfQr('BA', 'https://evil.test/sefaz.ba.gov.br'),
        }),
      ),
    ).rejects.toMatchObject({ code: 'nf_ba_qr_required' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([
    ['<span id="lblInformacao">Chave inexistente</span>', 'nf_invalid_qr'],
    ['<span id="lblInformacao">Erro interno</span>', 'nf_collector_failed'],
    ['<form action="https://evil.test/"></form>', 'nf_fetch_failed'],
    ['<p>vazio</p>', 'nf_empty_items'],
  ])('maps Bahia page %s [CA-07] [CA-08]', async (html, code) => {
    await expect(
      new BaNfCollector(page(html)).collect(baQr),
    ).rejects.toMatchObject({ code });
  });
});
