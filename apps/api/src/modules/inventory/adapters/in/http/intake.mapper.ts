import type {
  Intake as IntakeDto,
  IntakeItemInput as ItemDto,
  IntakeSummary as SummaryDto,
} from '@estoque/contracts';
import type { IntakeSummary } from '../../../application/ports/intake-repository.js';
import type { Intake, IntakeItemInput } from '../../../domain/intake.js';
import { Money } from '../../../domain/money.js';
import { Quantity } from '../../../domain/quantity.js';

export const toItemInput = (item: ItemDto): IntakeItemInput => ({
  ...item,
  quantity: Quantity.of(item.quantity, item.unit),
  unitPrice:
    item.unitPrice === null || item.unitPrice === undefined
      ? null
      : Money.of(item.unitPrice),
});

export function toIntakeDto(intake: Intake): IntakeDto {
  const s = intake.snapshot();
  const { parser } = s.rawPayload;
  return {
    id: s.id,
    source: s.source,
    status: s.status,
    rawInput: s.rawInput,
    stateCode: s.stateCode,
    mediaUrl: null,
    storeName: s.storeName,
    errorMessage: s.errorMessage,
    parser: typeof parser === 'string' && parser ? parser : null,
    confirmedAt: s.confirmedAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    items: s.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      quantity: item.quantity.value,
      unit: item.quantity.unit,
      category: item.category,
      unitPrice: item.unitPrice?.amount ?? null,
      confidence: item.confidence,
      matchedExisting: item.matchedExisting,
      excluded: item.excluded,
      sortOrder: item.sortOrder,
    })),
  };
}

export const toSummaryDto = (s: IntakeSummary): SummaryDto => ({
  ...s,
  createdAt: s.createdAt.toISOString(),
  updatedAt: s.updatedAt.toISOString(),
});
