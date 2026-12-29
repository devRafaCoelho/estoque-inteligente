import type {
  ParsedText,
  ParseIntent,
  TextParser,
} from '../../../application/ports/text-parser.js';
import type { AiClient } from './ai-client.js';
import { TEXT_SYSTEM_PROMPT, textPrompt } from './ai-prompts.js';
import { extractJson, readItems } from './parsed-items.js';

export class GeminiTextParser implements TextParser {
  readonly aiConfigured = true;

  constructor(
    private readonly client: AiClient,
    private readonly timeoutMs = 20_000,
  ) {}

  async parse(
    text: string,
    intent: ParseIntent,
    hints: readonly string[] = [],
  ): Promise<ParsedText> {
    const content = await this.client.complete(
      TEXT_SYSTEM_PROMPT,
      textPrompt(intent, text, hints),
      this.timeoutMs,
    );
    const { items } = readItems(extractJson(content));
    return { action: intent, parser: 'gemini', items };
  }
}
