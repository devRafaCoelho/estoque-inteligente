import { describe, expect, it, vi } from 'vitest';
import { completion, fakeAi, hang } from '../../../../../../test/fake-ai.js';
import { GeminiTextParser } from './gemini-text-parser.js';

const answer = (content: unknown) =>
  new GeminiTextParser(fakeAi(async () => completion(content)));

describe('GeminiTextParser', () => {
  it('calls the completions endpoint and normalizes items [CA-02]', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      completion(
        '```json\n{"items":[{"name":" Arroz ","quantity":"2","unit":"quilo"}]}\n```',
      ),
    );

    const result = await new GeminiTextParser(fakeAi(fetcher)).parse(
      '2kg arroz',
      'add',
      ['Arroz integral'],
    );

    expect(result).toEqual({
      action: 'add',
      parser: 'gemini',
      items: [
        {
          name: 'Arroz',
          quantity: 2,
          unit: 'kg',
          category: 'grocery',
          unitPrice: null,
          confidence: 0.75,
        },
      ],
    });
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe('https://ai.test/v1/chat/completions');
    expect(String(init?.body)).toContain('Arroz integral');
  });

  it.each([
    ['no json', 'invalid_response'],
    [{ items: [] }, 'empty'],
    [{ items: [{ name: 'Arroz', quantity: 0 }] }, 'invalid_response'],
    [{ items: [{ quantity: 1 }] }, 'invalid_response'],
  ])('rejects an unusable answer %# [CA-02]', async (content, failure) => {
    await expect(
      answer(content).parse('2kg arroz', 'add'),
    ).rejects.toMatchObject({
      failure,
    });
  });

  it('aborts when the deadline passes [CA-16]', async () => {
    const parser = new GeminiTextParser(fakeAi(hang), 20);
    await expect(parser.parse('2kg arroz', 'add')).rejects.toMatchObject({
      failure: 'timeout',
    });
  });
});
