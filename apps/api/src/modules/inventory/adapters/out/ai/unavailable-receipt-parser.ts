import type {
  ParsedReceipt,
  ReceiptParser,
} from '../../../application/ports/receipt-parser.js';
import { ReceiptParseError } from '../../../domain/errors.js';

/** Não há leitura de imagem sem IA. */
export class UnavailableReceiptParser implements ReceiptParser {
  async parse(): Promise<ParsedReceipt> {
    throw new ReceiptParseError('ai_not_configured');
  }
}
