import type {
  ParsedText,
  ParseIntent,
  TextParser,
} from '../../../application/ports/text-parser.js';
import { TextParseError } from '../../../domain/errors.js';
import { heuristicItems } from './text-heuristics.js';

export function assertTextLength(text: string): void {
  if (text.trim().length < 3) throw new TextParseError('too_short');
}

export class HeuristicTextParser implements TextParser {
  readonly aiConfigured = false;

  async parse(text: string, intent: ParseIntent): Promise<ParsedText> {
    assertTextLength(text);
    const items = heuristicItems(text, intent === 'consume');
    if (!items.length) {
      throw new TextParseError(
        intent === 'consume' ? 'no_consume_items' : 'no_items',
      );
    }
    return { action: intent, parser: 'heuristic', items };
  }
}
