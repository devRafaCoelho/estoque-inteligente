import { describe, expect, it, vi } from 'vitest';
import { toProblem } from '../../in/http/inventory-errors.js';
import { completion, fakeAi, hang } from '../../../../../../test/fake-ai.js';
import { RecordingLogger } from '../../../../../../test/inventory-fakes.js';
import { ReceiptParseError } from '../../../domain/errors.js';
import { GeminiReceiptParser } from './gemini-receipt-parser.js';
import { UnavailableReceiptParser } from './unavailable-receipt-parser.js';

const image = { buffer: Buffer.from('img'), mimeType: 'image/png' };

async function problemOf(pending: Promise<unknown>) {
  try {
    await pending;
  } catch (error) {
    if (error instanceof ReceiptParseError) return toProblem(error);
    throw error;
  }
  throw new Error('expected a failure');
}
const parserFor = (fetcher: typeof fetch, logger = new RecordingLogger()) =>
  new GeminiReceiptParser(fakeAi(fetcher), logger, 20);
const status =
  (code: number, body = 'segredo') =>
  async () =>
    new Response(body, { status: code });

describe('GeminiReceiptParser', () => {
  it('reads store and items from the image [CA-03]', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      completion({
        storeName: 'Mercado',
        items: [{ name: 'Arroz', quantity: 1, unit: 'kg', unitPrice: 12.9 }],
      }),
    );
    expect(await parserFor(fetcher).parse(image, [])).toMatchObject({
      action: 'add',
      parser: 'vision',
      storeName: 'Mercado',
      items: [{ name: 'Arroz', unitPrice: 12.9 }],
    });
    expect(String(fetcher.mock.calls[0]?.[1]?.body)).toContain(
      'data:image/png;base64,aW1n',
    );
  });

  it.each<[typeof fetch, number, string | undefined]>([
    [status(404), 503, undefined],
    [status(429), 429, undefined],
    [status(401), 503, 'ai_auth_failed'],
    [status(400, 'API key not valid'), 503, 'ai_auth_failed'],
    [status(413), 413, 'ai_payload_too_large'],
    [hang, 504, 'ai_timeout'],
    [status(500), 422, 'ai_vision_failed'],
    [async () => completion('nada'), 422, undefined],
    [async () => completion({ items: [] }), 422, undefined],
    [async () => completion({ items: [{ name: 'x' }] }), 422, undefined],
  ])('maps failure %# [CA-04] [CA-16]', async (fetcher, expected, code) => {
    const logger = new RecordingLogger();
    const problem = await problemOf(
      parserFor(fetcher, logger).parse(image, []),
    );
    expect(problem.status).toBe(expected);
    expect(problem.extensions).toEqual(code ? { code } : undefined);
    expect(logger.events).toHaveLength(1);
    expect(Object.keys(logger.events[0] ?? {})).toEqual(['event', 'code']);
  });

  it('rejects an empty image and a missing AI [CA-04]', async () => {
    const empty = { ...image, buffer: Buffer.alloc(0) };
    expect(await problemOf(parserFor(hang).parse(empty, []))).toMatchObject({
      status: 400,
    });
    expect(
      await problemOf(new UnavailableReceiptParser().parse()),
    ).toMatchObject({ status: 503 });
  });
});
