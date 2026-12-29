import type { Intake } from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import { storable, type IntakeDrafter } from '../intake-drafter.js';
import type { ProductCatalog } from '../ports/product-catalog.js';
import type { ReceiptImage, ReceiptParser } from '../ports/receipt-parser.js';

export class ParseReceiptPhoto {
  constructor(
    private readonly parser: ReceiptParser,
    private readonly catalog: ProductCatalog,
    private readonly drafter: IntakeDrafter,
  ) {}

  async execute(
    scope: InventoryScope,
    image: ReceiptImage & { fileName?: string },
  ): Promise<Intake> {
    const hints = await this.catalog.hints(scope);
    const parsed = await this.parser.parse(
      { buffer: image.buffer, mimeType: image.mimeType },
      hints,
    );
    const originalName = storable(image.fileName ?? '') || null;
    // Da imagem ficam só tipo, nome e tamanho (ADR-0009).
    return this.drafter.draft(
      scope,
      {
        source: 'receipt_photo',
        rawInput: originalName,
        storeName: parsed.storeName,
        rawPayload: {
          parser: parsed.parser,
          action: parsed.action,
          storeName: parsed.storeName,
          mimeType: image.mimeType,
          originalName,
          sizeBytes: image.buffer.byteLength,
          aiConfigured: true,
        },
      },
      parsed.items,
    );
  }
}
