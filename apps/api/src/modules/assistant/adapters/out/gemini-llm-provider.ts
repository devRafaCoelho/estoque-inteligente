import { z } from 'zod';
import { traced } from '../../../../shared/telemetry/tracing.js';
import {
  LlmError,
  type LlmOutput,
  type LlmProvider,
  type LlmRequest,
} from '../../application/ports/llm-provider.js';
import type { ToolArgs } from '../../domain/intent.js';

const TIMEOUT_MS = 20_000;

const systemPrompt = (
  context: string,
) => `Você é o assistente do app Estoque Inteligente (português do Brasil).
Escolha UMA tool adequada à intenção do usuário:
- answer: perguntas factuais (estoque, quantidades, o que está acabando)
- propose_stock_out: usuário quer registrar consumo/baixa
- propose_intake: usuário quer registrar compra/entrada no estoque
- propose_shopping_list: usuário quer saber o que comprar — propõe itens; só grava após CTA
- finance_tip: gastos do mês, dicas financeiras

REGRAS:
- Prefira tools em vez de inventar números.
- Use só o contexto abaixo como verdade; não invente saldos.
- Para baixa, passe o texto completo do usuário em propose_stock_out.text.
- Para compra/entrada, passe o texto completo em propose_intake.text.
- Propostas mutáveis sempre passam por card/CTA de revisão (nunca confirme estoque no chat).

Contexto atual do usuário:
${context}`;

const ArgsSchema = z.record(z.string(), z.unknown());

const CompletionSchema = z.object({
  choices: z.array(
    z.object({
      message: z.object({
        content: z
          .union([
            z.string(),
            z.array(
              z.union([z.string(), z.object({ text: z.string().nullish() })]),
            ),
          ])
          .nullish(),
        tool_calls: z
          .array(
            z.object({
              function: z.object({
                name: z.string().min(1),
                arguments: z.unknown().optional(),
              }),
            }),
          )
          .nullish(),
      }),
    }),
  ),
});

function parseArgs(raw: unknown): ToolArgs {
  try {
    const parsed = ArgsSchema.safeParse(
      typeof raw === 'string' ? JSON.parse(raw) : raw,
    );
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

function parseOutput(body: string): LlmOutput {
  let parsed: z.infer<typeof CompletionSchema>;
  try {
    parsed = CompletionSchema.parse(JSON.parse(body));
  } catch {
    throw new LlmError('invalid_response');
  }
  const message = parsed.choices[0]?.message;
  const call = message?.tool_calls?.[0]?.function;
  const content = message?.content ?? '';
  const text = Array.isArray(content)
    ? content
        .map((part) => (typeof part === 'string' ? part : (part.text ?? '')))
        .join('')
    : content;
  return {
    toolCall: call
      ? { name: call.name, args: parseArgs(call.arguments) }
      : null,
    text: text.trim(),
  };
}

function classify(status: number): string {
  if (status === 429) return 'rate_limited';
  if (status === 401 || status === 403) return 'auth';
  if (status === 404) return 'model_unavailable';
  return `http_${status}`;
}

/** Chama `chat/completions` na API compatível com a da OpenAI. */
export class GeminiLlmProvider implements LlmProvider {
  private readonly endpoint: string;

  constructor(
    private readonly config: { apiKey: string; baseUrl: string; model: string },
    private readonly fetcher: typeof fetch = fetch,
    private readonly timeoutMs = TIMEOUT_MS,
  ) {
    this.endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  }

  /** O prazo cobre a resposta inteira, inclusive a leitura do corpo. */
  async complete(request: LlmRequest): Promise<LlmOutput> {
    return traced(
      'ai.chat',
      {
        type: 'client',
        attributes: {
          'peer.service': 'ai',
          'gen_ai.request.model': this.config.model,
        },
        failure: (error) => (error instanceof LlmError ? error.code : 'failed'),
      },
      () => this.send(request),
    );
  }

  private async send(request: LlmRequest): Promise<LlmOutput> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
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
          max_tokens: 400,
          tools: request.tools.map((definition) => ({
            type: 'function',
            function: definition,
          })),
          tool_choice: 'auto',
          messages: [
            { role: 'system', content: systemPrompt(request.context) },
            ...request.history,
            { role: 'user', content: request.message },
          ],
        }),
        signal: controller.signal,
      });
      const body = await res.text();
      if (!res.ok) throw new LlmError(classify(res.status));
      return parseOutput(body);
    } catch (error) {
      if (error instanceof LlmError) throw error;
      throw new LlmError(controller.signal.aborted ? 'timeout' : 'failed');
    } finally {
      clearTimeout(timer);
    }
  }
}
