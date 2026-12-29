import type { Intake } from '../../domain/intake.js';
import type { InventoryScope } from '../../domain/scope.js';
import type { IntakeDrafter } from '../intake-drafter.js';
import type { ProductCatalog } from '../ports/product-catalog.js';
import type { TextParser } from '../ports/text-parser.js';

export class ParseIntakeText {
  constructor(
    private readonly parser: TextParser,
    private readonly catalog: ProductCatalog,
    private readonly drafter: IntakeDrafter,
  ) {}

  async execute(
    scope: InventoryScope,
    text: string,
    source: 'natural_language' | 'chat' = 'natural_language',
  ): Promise<Intake> {
    const { aiConfigured } = this.parser;
    const hints = aiConfigured ? await this.catalog.hints(scope) : [];
    // Fora de transação: a IA pode levar vários segundos.
    const parsed = await this.parser.parse(text, 'add', hints);
    return this.drafter.draft(
      scope,
      {
        source,
        rawInput: text,
        rawPayload: {
          parser: parsed.parser,
          action: parsed.action,
          aiConfigured,
          via: source === 'chat' ? 'propose_intake' : 'intake_parse_text',
        },
      },
      parsed.items,
    );
  }
}
