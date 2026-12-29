import { InvalidItemCountError } from '../domain/errors.js';
import {
  Intake,
  MAX_INTAKE_ITEMS,
  type IntakeDraftInput,
} from '../domain/intake.js';
import { Money } from '../domain/money.js';
import { Quantity } from '../domain/quantity.js';
import type { InventoryScope } from '../domain/scope.js';
import { logDrafted } from './intake-drafts.js';
import type { Clock } from './ports/clock.js';
import type { IntakeRepository } from './ports/intake-repository.js';
import type { InventoryLogger } from './ports/inventory-logger.js';
import type { ProductMatcher } from './ports/product-matcher.js';
import type { ParsedItem } from './ports/text-parser.js';
import type { UnitOfWork } from './ports/unit-of-work.js';

/** O Postgres não guarda o caractere nulo em texto nem em JSON. */
export const storable = (text: string) => text.replaceAll('\u0000', '');

type DraftFields = Omit<IntakeDraftInput, 'userId' | 'items' | 'now'>;

/** Transforma itens lidos num rascunho, qualquer que seja a origem. */
export class IntakeDrafter {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly intakes: IntakeRepository,
    private readonly matcher: ProductMatcher,
    private readonly clock: Clock,
    private readonly logger: InventoryLogger,
  ) {}

  async draft(
    scope: InventoryScope,
    fields: DraftFields,
    parsed: readonly (ParsedItem & { sortOrder?: number })[],
  ): Promise<Intake> {
    if (!parsed.length || parsed.length > MAX_INTAKE_ITEMS) {
      throw new InvalidItemCountError(MAX_INTAKE_ITEMS);
    }
    const items = parsed.map((item) => ({
      ...item,
      name: storable(item.name).trim().slice(0, 200),
    }));
    const quantities = items.map((item) =>
      Quantity.positive(item.quantity, item.unit),
    );
    const matches = await this.matcher.match(
      scope,
      items.map((item) => item.name),
    );

    const storeName = fields.storeName
      ? storable(fields.storeName).slice(0, 200)
      : null;
    const intake = Intake.draft({
      ...fields,
      userId: scope.userId,
      now: this.clock.now(),
      rawInput: fields.rawInput ? storable(fields.rawInput) : null,
      storeName,
      rawPayload: {
        ...fields.rawPayload,
        ...(fields.rawPayload && 'storeName' in fields.rawPayload
          ? { storeName }
          : {}),
        modelItems: items,
      },
      items: items.map((item, i) => ({
        ...item,
        quantity: quantities[i] ?? Quantity.positive(item.quantity, item.unit),
        unitPrice: item.unitPrice === null ? null : Money.of(item.unitPrice),
        productId: matches[i]?.id ?? null,
        matchedExisting: Boolean(matches[i]),
      })),
    });
    await this.uow.run(() => this.intakes.create(intake));
    logDrafted(this.logger, intake);
    return intake;
  }
}
