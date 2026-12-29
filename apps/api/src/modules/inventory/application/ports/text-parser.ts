import type { ProductCategory, StockUnit } from '../../domain/quantity.js';

export type ParseIntent = 'add' | 'consume';

/** Item lido de texto, foto ou nota, antes do casamento. */
export interface ParsedItem {
  name: string;
  quantity: number;
  unit: StockUnit;
  category: ProductCategory;
  unitPrice: number | null;
  confidence: number;
}

export interface ParsedText {
  action: ParseIntent;
  parser: 'gemini' | 'heuristic';
  items: ParsedItem[];
}

export interface TextParser {
  /** Indica se há IA por trás deste leitor. */
  readonly aiConfigured: boolean;
  /** Lança `TextParseError` quando não há itens reconhecíveis. */
  parse(
    text: string,
    intent: ParseIntent,
    hints?: readonly string[],
  ): Promise<ParsedText>;
}
export const TEXT_PARSER = Symbol('TEXT_PARSER');
