import { describe, expect, it, vi } from 'vitest';
import type { LlmRequest } from '../../application/ports/llm-provider.js';
import { GeminiLlmProvider } from './gemini-llm-provider.js';

const config = { apiKey: 'k', baseUrl: 'https://ai.test/v1/', model: 'm' };
const request: LlmRequest = {
  context: 'CTX',
  history: [{ role: 'assistant', content: 'antes' }],
  message: 'oi',
  tools: [{ name: 'answer', description: 'd', parameters: {} }],
};
const reply = (message: object) =>
  new Response(JSON.stringify({ choices: [{ message }] }));
const run = (res: Response) =>
  new GeminiLlmProvider(config, async () => res).complete(request);

describe('GeminiLlmProvider', () => {
  it('sends tools and reads the tool call [CA-06]', async () => {
    const fetcher = vi.fn<typeof fetch>(async () =>
      reply({
        content: null,
        tool_calls: [
          { function: { name: 'answer', arguments: '{"question":"q"}' } },
        ],
      }),
    );
    const out = await new GeminiLlmProvider(config, fetcher).complete(request);
    expect(out).toEqual({
      toolCall: { name: 'answer', args: { question: 'q' } },
      text: '',
    });
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe('https://ai.test/v1/chat/completions');
    const body = JSON.parse(String(init?.body));
    expect(body.tools[0]).toEqual({
      type: 'function',
      function: request.tools[0],
    });
    expect(body.messages[0].content).toContain('CTX');
    expect(body.messages.slice(1)).toEqual([
      { role: 'assistant', content: 'antes' },
      { role: 'user', content: 'oi' },
    ]);
  });

  it('reads text parts and tolerates bad arguments [CA-06]', async () => {
    expect(
      await run(
        reply({
          content: [' Olá', { text: '! ' }],
          tool_calls: [{ function: { name: 'answer', arguments: '{' } }],
        }),
      ),
    ).toEqual({ toolCall: { name: 'answer', args: {} }, text: 'Olá!' });
  });

  it.each([
    [429, 'rate_limited'],
    [401, 'auth'],
    [404, 'model_unavailable'],
    [500, 'http_500'],
    [200, 'invalid_response'],
  ])('classifies HTTP %i [CA-06]', async (status, code) => {
    await expect(run(new Response('nope', { status }))).rejects.toMatchObject({
      code,
    });
  });

  it('classifies timeouts and network failures [CA-06]', async () => {
    const hang: typeof fetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new Error()));
      });
    await expect(
      new GeminiLlmProvider(config, hang, 5).complete(request),
    ).rejects.toMatchObject({ code: 'timeout' });
    const down: typeof fetch = async () => {
      throw new TypeError('fetch failed');
    };
    await expect(
      new GeminiLlmProvider(config, down).complete(request),
    ).rejects.toMatchObject({ code: 'failed' });
  });
});
