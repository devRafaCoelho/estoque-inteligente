import {
  IntakeResponseSchema,
  NfCoverageResponseSchema,
  NfStatsResponseSchema,
  ProblemExtensionsSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  PORTAL_FETCH,
  type FetchLike,
} from '../src/modules/inventory/adapters/out/nf/portal-client.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { fakePortals, NF_SAMPLES, nfKey, nfQr } from './fake-nf.js';

const extensionsOf = (problem: unknown) =>
  ProblemExtensionsSchema.parse(problem);

describe('invoice routes', () => {
  let app: ContractApp;
  let portal: FetchLike = fakePortals;
  const visited: string[] = [];

  const parse = (token: string, body: object) =>
    app.call('POST', '/api/intakes/parse-nf-qr', { token, body });

  beforeAll(async () => {
    const fetcher: FetchLike = (url, init) => {
      visited.push(url);
      return portal(url, init);
    };
    app = await startContractApp([[PORTAL_FETCH, fetcher]], {
      AI_PARSE_DAILY_LIMIT: '1',
    });
  });
  afterAll(() => app.close());

  it.each(NF_SAMPLES)('reads a $state invoice [CA-06]', async (sample) => {
    const { token } = await app.signUp();
    const { intake } = await app.ok(
      parse(token, { qrContent: sample.qr, stateCode: 'AM' }),
      IntakeResponseSchema,
      201,
    );
    expect(intake).toMatchObject({
      source: 'nf_qr',
      stateCode: sample.state,
      storeName: sample.store,
      parser: 'nf_collector',
      items: [{ unit: 'pack' }, { unit: 'box' }],
    });
  });

  it('ignores the AI daily limit [CA-05]', async () => {
    const { token } = await app.signUp();
    const text = () =>
      app.call('POST', '/api/intakes/parse-text', { token, body: {} });
    await app.fail(text(), 422);
    await app.fail(text(), 429);
    await app.ok(
      parse(token, { accessKey: nfKey('SP') }),
      IntakeResponseSchema,
      201,
    );
  });

  it('answers with typed extensions and records attempts [CA-07] [CA-15]', async () => {
    const { token } = await app.signUp();
    expect(
      extensionsOf(await app.fail(parse(token, { accessKey: '123' }), 400)),
    ).toEqual({ code: 'nf_invalid_payload', reason: 'notFound' });
    expect(
      extensionsOf(
        await app.fail(parse(token, { accessKey: nfKey('AM') }), 422),
      ),
    ).toEqual({
      code: 'nf_uf_unsupported',
      stateCode: 'AM',
      supported: ['SP', 'MG', 'BA', 'RJ', 'PR'],
      fallback: 'photo',
    });
    try {
      portal = async () => {
        throw new Error('down');
      };
      expect(
        extensionsOf(
          await app.fail(parse(token, { accessKey: nfKey('SP') }), 502),
        ),
      ).toEqual({ code: 'nf_fetch_failed', fallback: 'photo' });
      portal = async () => new Response('<p>nada</p>');
      expect(
        extensionsOf(
          await app.fail(parse(token, { accessKey: nfKey('SP') }), 422),
        ),
      ).toMatchObject({ code: 'nf_empty_items', fallback: 'photo' });
    } finally {
      portal = fakePortals;
    }

    expect(
      await app.ok(
        app.call('GET', '/api/nf/collector-stats?days=3', { token }),
        NfStatsResponseSchema,
      ),
    ).toEqual({
      days: 3,
      byState: [
        { state_code: 'SP', total: 2, successes: 0, failures: 2 },
        { state_code: 'AM', total: 1, successes: 0, failures: 1 },
      ],
    });
  });

  it('never visits a foreign QR address [CA-08]', async () => {
    const { token } = await app.signUp();
    visited.length = 0;
    await app.ok(
      parse(token, {
        qrContent: nfQr('SP', 'https://evil.test/nfce.fazenda.sp.gov.br'),
      }),
      IntakeResponseSchema,
      201,
    );
    expect(visited.map((u) => new URL(u).hostname)).toEqual([
      'www.nfce.fazenda.sp.gov.br',
    ]);
  });

  it('serves coverage without login [CA-15]', async () => {
    const coverage = await app.ok(
      app.call('GET', '/api/nf/coverage'),
      NfCoverageResponseSchema,
    );
    expect(coverage.supportedStates).toEqual(['SP', 'MG', 'BA', 'RJ', 'PR']);
    await app.fail(app.call('GET', '/api/nf/collector-stats'), 401);
  });

  it('serves every route of the spec from Nest [CA-18]', async () => {
    await app.expectDocumented([
      ['GET', '/api/intakes'],
      ['POST', '/api/intakes'],
      ['POST', '/api/intakes/clear-drafts'],
      ['POST', '/api/intakes/parse-text'],
      ['POST', '/api/intakes/parse-image'],
      ['POST', '/api/intakes/parse-nf-qr'],
      ['GET', '/api/intakes/:id'],
      ['PATCH', '/api/intakes/:id'],
      ['POST', '/api/intakes/:id/cancel'],
      ['GET', '/api/nf/coverage'],
      ['GET', '/api/nf/collector-stats'],
    ]);
  });
});
