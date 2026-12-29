import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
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
import { testLogger } from './test-app.js';

const MARK = 'Zyxwvut';
const IMAGE = 'imagem-secreta-do-cupom';
const ok = {
  storeName: `Loja ${MARK}`,
  items: [{ name: `Produto ${MARK}`, quantity: 1, unit: 'un' }],
};

describe('intake logs', () => {
  let app: ContractApp;
  let ai: { status: number; content: unknown } = { status: 200, content: ok };
  let portal: FetchLike;

  const server = createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      res.statusCode = ai.status;
      res.end(
        ai.status === 200
          ? JSON.stringify({
              choices: [
                {
                  message: {
                    content:
                      typeof ai.content === 'string'
                        ? ai.content
                        : JSON.stringify(ai.content),
                  },
                },
              ],
            })
          : `erro ${MARK} ${IMAGE}`,
      );
    });
  });

  beforeAll(async () => {
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const fetcher: FetchLike = (url, init) => portal(url, init);
    app = await startContractApp(
      [
        [PORTAL_FETCH, fetcher],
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
  });
  afterAll(async () => {
    await app.close();
    server.closeAllConnections();
    server.close();
  });

  it('records events without the submitted content [CA-16]', async () => {
    const { token } = await app.signUp();
    const post = async (path: string, body: object) =>
      (await app.call('POST', `/api/intakes/${path}`, { token, body })).status;
    const photo = async () => {
      const form = new FormData();
      form.append(
        'image',
        new Blob([IMAGE], { type: 'image/png' }),
        `${MARK}.png`,
      );
      const res = await fetch(`${app.url}/api/intakes/parse-image`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      return res.status;
    };
    const sp = nfQr('SP', `https://www.nfce.fazenda.sp.gov.br/${MARK}`);
    const ba = nfQr('BA', `http://nfe.sefaz.ba.gov.br/${MARK}`);
    const html = (body: string) => async () => new Response(body);

    expect(await post('parse-text', { text: `2 ${MARK}` })).toBe(201);
    expect(await photo()).toBe(201);
    ai = { status: 401, content: null };
    expect(await post('parse-text', { text: `2 ${MARK}` })).toBe(201);
    expect(await photo()).toBe(503);
    ai = { status: 200, content: `{${MARK}}` };
    expect(await photo()).toBe(422);
    ai = { status: 200, content: { items: [] } };
    expect(await post('parse-text', { text: 'a, b, c' })).toBe(422);

    portal = html(
      `<table><tr><td><span class="txtTit">${MARK}</span></td></tr></table>`,
    );
    expect(await post('parse-nf-qr', { qrContent: sp })).toBe(201);
    portal = async (url) => {
      throw new Error(`failed ${url}`);
    };
    expect(await post('parse-nf-qr', { qrContent: sp })).toBe(502);
    portal = html(`captcha ${MARK}`);
    expect(await post('parse-nf-qr', { qrContent: sp })).toBe(502);
    portal = html(`<span id="lblInformacao">Erro ${MARK}</span>`);
    expect(await post('parse-nf-qr', { qrContent: ba })).toBe(502);
    portal = html('<p></p>');
    expect(await post('parse-nf-qr', { qrContent: sp })).toBe(422);

    expect(app.logs().map((log) => log.event)).toEqual(
      expect.arrayContaining([
        'inventory.intake_drafted',
        'inventory.parse_fallback',
        'inventory.receipt_failed',
        'inventory.nf_collected',
      ]),
    );
    const logs = app.rawLogs.join('');
    expect(logs).toContain('Erro ao atender a requisição');
    for (const secret of [
      MARK,
      IMAGE,
      Buffer.from(IMAGE).toString('base64'),
      nfKey('SP'),
      nfKey('BA'),
      'gov.br',
    ]) {
      expect(logs.toLowerCase()).not.toContain(secret.toLowerCase());
    }
  });
});
