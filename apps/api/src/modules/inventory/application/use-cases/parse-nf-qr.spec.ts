import { describe, expect, it } from 'vitest';
import { nfKey, nfQr } from '../../../../../test/fake-nf.js';
import { nfFakes } from '../../../../../test/inventory-fakes.js';
import { toProblem } from '../../adapters/in/http/inventory-errors.js';
import { NfCollectionError } from '../../domain/errors.js';

describe('ParseNfQr', () => {
  it('creates an nf_qr draft with the state of the key [CA-06]', async () => {
    const f = nfFakes();
    const qr = nfQr('SP', 'https://www.nfce.fazenda.sp.gov.br/qrcode');

    const intake = (
      await f.parseNf.execute(f.scope, { qrContent: qr })
    ).snapshot();

    expect(f.seen).toEqual([false]);
    expect(intake).toMatchObject({
      source: 'nf_qr',
      stateCode: 'SP',
      accessKey: nfKey('SP'),
      rawInput: qr,
      storeName: 'Mercado',
      rawPayload: {
        parser: 'nf_collector',
        collector: 'SP',
        model: '65',
        consultaUrl: 'https://portal.test/1',
      },
      items: [{ name: 'Arroz', category: 'other', confidence: 0.9 }],
    });
    expect(f.attempts.rows).toMatchObject([
      { userId: f.scope.userId, stateCode: 'SP', success: true },
    ]);
    expect(f.logger.events[0]).toEqual({
      event: 'nfCollected',
      stateCode: 'SP',
      success: true,
      code: null,
    });
  });

  it.each([
    ['AM', null, 422, 'nf_uf_unsupported'],
    [
      'SP',
      new NfCollectionError('nf_fetch_failed', 'fora'),
      502,
      'nf_fetch_failed',
    ],
    ['SP', new Error('segredo'), 502, 'nf_collector_failed'],
    [
      'SP',
      new NfCollectionError('nf_empty_items', 'vazia'),
      422,
      'nf_empty_items',
    ],
  ] as const)(
    'records failure %# [CA-07]',
    async (state, error, status, code) => {
      const f = nfFakes();
      f.behavior.error = error;

      const caught: unknown = await f.parseNf
        .execute(f.scope, { accessKey: nfKey(state) })
        .catch((e: unknown) => e);

      if (!(caught instanceof NfCollectionError)) throw new Error('no failure');
      const problem = toProblem(caught);
      expect(problem).toMatchObject({
        status,
        extensions: { code, fallback: 'photo' },
      });
      expect(JSON.stringify(problem)).not.toContain('segredo');
      expect(f.attempts.rows).toMatchObject([
        { stateCode: state, success: false, metadata: { code } },
      ]);
    },
  );

  it('rejects an invoice without items [CA-07]', async () => {
    const f = nfFakes();
    f.behavior.empty = true;
    await expect(
      f.parseNf.execute(f.scope, { accessKey: nfKey('SP') }),
    ).rejects.toMatchObject({ code: 'nf_empty_items' });
  });

  it('survives a failure to record the attempt [CA-07]', async () => {
    const f = nfFakes();
    f.attempts.broken = true;
    await f.parseNf.execute(f.scope, { accessKey: nfKey('SP') });
    expect(f.logger.events).toContainEqual({
      event: 'nfLogFailed',
      stateCode: 'SP',
    });
  });
});
