import type { StockUnit } from '@estoque/contracts';
import type { DailyRateLimiter } from '../../../../shared/rate-limit/daily-rate-limiter.js';
import type { TextParser } from '../../application/ports/text-parser.js';
import { TextParseError } from '../../domain/errors.js';

export interface ReadItem {
  name: string;
  quantity: number;
  unit: StockUnit;
}

const MAX_HINTS = 40;

/** Leitura de itens em texto livre para outros módulos. Não grava nada. */
export class ItemTextReader {
  constructor(
    private readonly parser: TextParser,
    private readonly fallback: TextParser,
    private readonly limiter: Pick<DailyRateLimiter, 'tryConsume'>,
  ) {}

  /** Lista vazia quando o texto não tem itens reconhecíveis. */
  async read(
    userId: string,
    text: string,
    hints: readonly string[] = [],
  ): Promise<ReadItem[]> {
    const useAi =
      this.parser.aiConfigured &&
      text.trim().length >= 3 &&
      this.limiter.tryConsume(userId, 'parse');
    try {
      const { items } = await (useAi ? this.parser : this.fallback).parse(
        text,
        'add',
        useAi ? hints.slice(0, MAX_HINTS) : [],
      );
      return items.map(({ name, quantity, unit }) => ({
        name,
        quantity,
        unit,
      }));
    } catch (error) {
      if (error instanceof TextParseError) return [];
      throw error;
    }
  }
}
