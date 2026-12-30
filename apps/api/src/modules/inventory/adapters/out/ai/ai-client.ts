import { z } from 'zod';
import { traced } from '../../../../../shared/telemetry/tracing.js';

export type AiFailure =
  | 'model_unavailable'
  | 'rate_limited'
  | 'auth'
  | 'too_large'
  | 'timeout'
  | 'failed'
  | 'invalid_response'
  | 'empty';

/** Falha da IA. Guarda só a classificação, nunca a mensagem externa. */
export class AiError extends Error {
  constructor(readonly failure: AiFailure) {
    super(`ai_${failure}`);
    this.name = 'AiError';
  }
}

export const failureOf = (error: unknown): AiFailure =>
  error instanceof AiError ? error.failure : 'failed';

export type AiContent =
  | string
  | (
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    )[];

const CompletionSchema = z.object({
  choices: z.array(
    z.object({ message: z.object({ content: z.string().nullish() }) }),
  ),
});

function classify(status: number, message: string): AiFailure {
  if (status === 404) return 'model_unavailable';
  if (status === 429) return 'rate_limited';
  if (
    status === 401 ||
    status === 403 ||
    /api.?key|invalid.?key|permission|unauthenticated|unauthorized/i.test(
      message,
    )
  ) {
    return 'auth';
  }
  if (
    status === 413 ||
    /payload|too large|request entity|maximum.*size/i.test(message)
  ) {
    return 'too_large';
  }
  if (/timeout|ETIMEDOUT|timed out|AbortError|deadline/i.test(message)) {
    return 'timeout';
  }
  return 'failed';
}

/** Cliente mínimo de `chat/completions`, compatível com a API da OpenAI. */
export class AiClient {
  private readonly endpoint: string;

  constructor(
    private readonly config: { apiKey: string; baseUrl: string; model: string },
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  }

  /** O prazo cobre a resposta inteira, inclusive a leitura do corpo. */
  async complete(
    system: string,
    content: AiContent,
    timeoutMs: number,
  ): Promise<string> {
    return traced(
      'ai.complete',
      {
        type: 'client',
        attributes: {
          'peer.service': 'ai',
          'gen_ai.request.model': this.config.model,
        },
        failure: failureOf,
      },
      () => this.send(system, content, timeoutMs),
    );
  }

  private async send(
    system: string,
    content: AiContent,
    timeoutMs: number,
  ): Promise<string> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await this.fetcher(this.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: this.config.model,
          temperature: 0.1,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content },
          ],
        }),
        signal: controller.signal,
      });
      const body = await res.text();
      if (!res.ok) throw new AiError(classify(res.status, body));
      try {
        const parsed = CompletionSchema.parse(JSON.parse(body));
        return parsed.choices[0]?.message.content ?? '';
      } catch {
        return '';
      }
    } catch (error) {
      if (error instanceof AiError) throw error;
      if (controller.signal.aborted) throw new AiError('timeout');
      const cause = error instanceof Error ? error.cause : undefined;
      const code =
        typeof cause === 'object' && cause !== null
          ? String(Reflect.get(cause, 'code') ?? '')
          : '';
      throw new AiError(classify(0, code));
    } finally {
      clearTimeout(timer);
    }
  }
}
