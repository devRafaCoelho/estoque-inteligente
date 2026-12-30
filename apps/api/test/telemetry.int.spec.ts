import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { AiClient } from '../src/modules/inventory/adapters/out/ai/ai-client.js';
import { GeminiReceiptParser } from '../src/modules/inventory/adapters/out/ai/gemini-receipt-parser.js';
import {
  PORTAL_FETCH,
  type FetchLike,
} from '../src/modules/inventory/adapters/out/nf/portal-client.js';
import { PinoInventoryLogger } from '../src/modules/inventory/adapters/out/pino-inventory-logger.js';
import { RECEIPT_PARSER } from '../src/modules/inventory/application/ports/receipt-parser.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { nfKey, nfQr } from './fake-nf.js';
import { stockUser, type StockUser } from './stock-flows.js';
import { startTestTelemetry, type TestTelemetry } from './telemetry.js';
import { testLogger } from './test-app.js';

const MARK = 'Zyxwvut';
const items = [{ name: `Produto ${MARK}`, quantity: 1, unit: 'un' }];

describe('telemetry', () => {
  let telemetry: TestTelemetry;
  let app: ContractApp;
  let me: StockUser;
  const ai = createServer((req, res) => {
    req.resume();
    req.on('end', () =>
      res.end(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ items }) } }],
        }),
      ),
    );
  });

  /** Espera o span da requisição, que termina depois da resposta. */
  async function traceOf(pending: Promise<Response>) {
    const res = await pending;
    expect(res.status).toBeLessThan(300);
    await res.text();
    const id = res.headers.get('x-request-id') ?? '';
    const root = await vi.waitFor(() => {
      const found = telemetry.trace(id).find((s) => !s.parentSpanContext);
      expect(found).toBeDefined();
      return found!;
    });
    return { id, root, names: telemetry.trace(id).map((s) => s.name) };
  }

  beforeAll(async () => {
    telemetry = startTestTelemetry();
    await new Promise<void>((r) => ai.listen(0, '127.0.0.1', r));
    const baseUrl = `http://127.0.0.1:${(ai.address() as AddressInfo).port}`;
    const portal: FetchLike = async () =>
      new Response(
        `<table><tr><td><span class="txtTit">${MARK}</span></td></tr></table>`,
      );
    app = await startContractApp(
      [
        [PORTAL_FETCH, portal],
        [
          RECEIPT_PARSER,
          new GeminiReceiptParser(
            new AiClient({ apiKey: 'k', baseUrl, model: 'm' }),
            new PinoInventoryLogger(testLogger),
          ),
        ],
      ],
      { AI_API_KEY: 'k', AI_BASE_URL: baseUrl },
    );
    me = await stockUser(app);
  });
  beforeEach(() => telemetry.reset());
  afterAll(async () => {
    await app.close();
    await telemetry.stop();
    ai.closeAllConnections();
    ai.close();
  });

  it('puts database and AI spans in the request trace [CA-02] [CA-03]', async () => {
    const { id, root, names } = await traceOf(
      me.call('POST', `/api/intakes/parse-text?q=${MARK}`, {
        text: `2 ${MARK}`,
      }),
    );
    expect(root.name).toBe('POST /api/intakes/parse-text');
    expect(names).toContain('ai.complete');
    expect(names).toContain('db.insert stock_intakes');

    const logs = app.logs().filter((l) => l.requestId === id);
    expect(logs.length).toBeGreaterThan(1);
    for (const log of logs) expect(log.traceId).toBe(id);
    const exported = telemetry
      .logs()
      .filter((l) => l.spanContext?.traceId === id);
    expect(exported.map((l) => l.attributes.route)).toContain(
      '/api/intakes/parse-text',
    );

    const dump = telemetry.dump();
    for (const secret of [MARK, me.token, me.userId]) {
      expect(dump).not.toContain(secret);
    }
  });

  it('keeps the trace through uploads, chat and SEFAZ [CA-02]', async () => {
    const form = new FormData();
    form.append(
      'image',
      new Blob([MARK.repeat(20_000)], { type: 'image/png' }),
      'a.png',
    );
    const photo = await traceOf(
      fetch(`${app.url}/api/intakes/parse-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${me.token}` },
        body: form,
      }),
    );
    expect(photo.names).toContain('ai.complete');

    const chat = await traceOf(
      me.call('POST', '/api/chat/messages', { message: `oi ${MARK}` }),
    );
    expect(chat.names).toContain('ai.chat');

    const nf = await traceOf(
      me.call('POST', '/api/intakes/parse-nf-qr', {
        qrContent: nfQr('SP', `https://www.nfce.fazenda.sp.gov.br/${MARK}`),
      }),
    );
    expect(nf.names).toContain('sefaz.request');
    expect(telemetry.dump()).not.toContain(nfKey('SP'));
    expect(telemetry.dump()).not.toContain(MARK);
  });

  it('continues the trace in the outbox delivery [CA-04]', async () => {
    const draft = await me.intakeDraft(items);
    const { id, root } = await traceOf(me.confirmIntake(draft, items));
    expect(root.name).toBe('POST /api/intakes/:id/confirm');

    await app.deliver();
    const spans = telemetry.trace(id);
    const delivery = spans.find((s) => s.name === 'outbox.deliver');
    expect(delivery?.attributes['messaging.destination.name']).toBe(
      'IntakeConfirmed',
    );
    expect(
      spans.some(
        (s) => s.parentSpanContext?.spanId === delivery?.spanContext().spanId,
      ),
    ).toBe(true);
  });
});
