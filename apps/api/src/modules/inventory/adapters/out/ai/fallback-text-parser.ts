import type { InventoryLogger } from '../../../application/ports/inventory-logger.js';
import type {
  ParsedText,
  ParseIntent,
  TextParser,
} from '../../../application/ports/text-parser.js';
import { failureOf } from './ai-client.js';
import { assertTextLength } from './heuristic-text-parser.js';
import { heuristicItems, looksCollapsed } from './text-heuristics.js';

/** Prefere o leitor principal e recorre ao reserva em qualquer falha. */
export class FallbackTextParser implements TextParser {
  readonly aiConfigured = true;

  constructor(
    private readonly primary: TextParser,
    private readonly fallback: TextParser,
    private readonly logger: InventoryLogger,
  ) {}

  async parse(
    text: string,
    intent: ParseIntent,
    hints: readonly string[] = [],
  ): Promise<ParsedText> {
    assertTextLength(text);
    let reason: string;
    try {
      const result = await this.primary.parse(text, intent, hints);
      const [only] = result.items;
      if (!only) {
        reason = 'empty';
      } else if (
        result.items.length === 1 &&
        looksCollapsed(only, heuristicItems(text, intent === 'consume'))
      ) {
        reason = 'collapsed';
      } else {
        return result;
      }
    } catch (error) {
      reason = failureOf(error);
    }
    this.logger.parseFallback({ reason });
    return this.fallback.parse(text, intent, hints);
  }
}
