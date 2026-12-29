import { AiClient } from '../src/modules/inventory/adapters/out/ai/ai-client.js';

export const completion = (content: unknown) =>
  Response.json({
    choices: [
      {
        message: {
          content:
            typeof content === 'string' ? content : JSON.stringify(content),
        },
      },
    ],
  });

/** Nunca responde: só termina quando a chamada é abortada. */
export const hang: typeof fetch = (_url, init) =>
  new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () =>
      reject(new DOMException('aborted', 'AbortError')),
    );
  });

export const fakeAi = (fetcher: typeof fetch) =>
  new AiClient(
    { apiKey: 'test-key', baseUrl: 'https://ai.test/v1/', model: 'm' },
    fetcher,
  );
