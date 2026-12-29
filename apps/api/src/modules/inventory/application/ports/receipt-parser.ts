import type { ParsedItem } from './text-parser.js';

/** Imagem do cupom, mantida só em memória (ADR-0009). */
export interface ReceiptImage {
  buffer: Uint8Array;
  mimeType: string;
}

export interface ParsedReceipt {
  action: 'add';
  parser: 'vision';
  storeName: string | null;
  items: ParsedItem[];
}

export interface ReceiptParser {
  /** Lança `ReceiptParseError` quando a leitura não é possível. */
  parse(image: ReceiptImage, hints: readonly string[]): Promise<ParsedReceipt>;
}
export const RECEIPT_PARSER = Symbol('RECEIPT_PARSER');
