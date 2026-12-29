import type { InventoryLogger } from '../../../application/ports/inventory-logger.js';
import type {
  ParsedReceipt,
  ReceiptImage,
  ReceiptParser,
} from '../../../application/ports/receipt-parser.js';
import {
  ReceiptParseError,
  type ReceiptFailure,
} from '../../../domain/errors.js';
import { failureOf, type AiClient, type AiFailure } from './ai-client.js';
import { RECEIPT_SYSTEM_PROMPT, receiptPrompt } from './ai-prompts.js';
import { extractJson, readItems, type AiJson } from './parsed-items.js';

const FAILURES: Record<AiFailure, ReceiptFailure> = {
  model_unavailable: 'ai_model_unavailable',
  rate_limited: 'ai_rate_limited',
  auth: 'ai_auth_failed',
  too_large: 'ai_payload_too_large',
  timeout: 'ai_timeout',
  failed: 'ai_vision_failed',
  invalid_response: 'ai_vision_failed',
  empty: 'ai_vision_failed',
};

export class GeminiReceiptParser implements ReceiptParser {
  constructor(
    private readonly client: AiClient,
    private readonly logger: InventoryLogger,
    private readonly timeoutMs = 60_000,
  ) {}

  async parse(
    { buffer, mimeType }: ReceiptImage,
    hints: readonly string[],
  ): Promise<ParsedReceipt> {
    if (!buffer.byteLength) throw new ReceiptParseError('empty_image');
    const data = Buffer.from(
      buffer.buffer,
      buffer.byteOffset,
      buffer.byteLength,
    ).toString('base64');

    let content: string;
    try {
      content = await this.client.complete(
        RECEIPT_SYSTEM_PROMPT,
        [
          { type: 'text', text: receiptPrompt(hints) },
          {
            type: 'image_url',
            image_url: { url: `data:${mimeType};base64,${data}` },
          },
        ],
        this.timeoutMs,
      );
    } catch (error) {
      throw this.fail(FAILURES[failureOf(error)]);
    }

    let json: AiJson;
    try {
      json = extractJson(content);
    } catch {
      throw this.fail('receipt_unreadable');
    }
    try {
      return { action: 'add', parser: 'vision', ...readItems(json) };
    } catch (error) {
      throw this.fail(
        failureOf(error) === 'empty' ? 'receipt_empty' : 'receipt_invalid',
      );
    }
  }

  private fail(code: ReceiptFailure) {
    this.logger.receiptFailed({ code });
    return new ReceiptParseError(code);
  }
}
