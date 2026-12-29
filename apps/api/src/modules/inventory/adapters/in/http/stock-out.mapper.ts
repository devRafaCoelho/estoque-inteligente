import type {
  StockOut as StockOutDto,
  StockOutItemInput as ItemDto,
  StockOutSummary as SummaryDto,
} from '@estoque/contracts';
import type { StockOutSummary } from '../../../application/ports/stock-out-repository.js';
import { Quantity } from '../../../domain/quantity.js';
import type { StockOut, StockOutItemInput } from '../../../domain/stock-out.js';

/** `availableQty` e `warning` do cliente ficam de fora. */
export const toStockOutItemInput = (item: ItemDto): StockOutItemInput => ({
  id: item.id,
  productId: item.productId?.toLowerCase(),
  name: item.name,
  quantity: Quantity.of(item.quantity, item.unit),
  confidence: item.confidence,
  matchedExisting: item.matchedExisting,
  excluded: item.excluded,
  allowZero: item.allowZero,
  sortOrder: item.sortOrder,
});

export function toStockOutDto(stockOut: StockOut): StockOutDto {
  const s = stockOut.snapshot();
  const { parser } = s.rawPayload;
  return {
    id: s.id,
    source: s.source,
    status: s.status,
    rawInput: s.rawInput,
    parser: typeof parser === 'string' && parser ? parser : null,
    errorMessage: s.errorMessage,
    confirmedAt: s.confirmedAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
    items: s.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      name: item.name,
      quantity: item.quantity.value,
      unit: item.quantity.unit,
      confidence: item.confidence,
      matchedExisting: item.matchedExisting,
      availableQty: item.availableQty?.value ?? null,
      warning: item.warning,
      excluded: item.excluded,
      sortOrder: item.sortOrder,
    })),
  };
}

export const toStockOutSummaryDto = (s: StockOutSummary): SummaryDto => ({
  ...s,
  createdAt: s.createdAt.toISOString(),
  updatedAt: s.updatedAt.toISOString(),
});
