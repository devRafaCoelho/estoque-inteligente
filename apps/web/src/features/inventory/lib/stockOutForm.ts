import type {
  StockOutItem,
  StockOutParseTextRequest,
} from '@estoque/contracts';
import { toStockUnit } from '../../../shared/api/catalog';
import type { StockOutConfirmBody } from '../../../shared/api/inventory';

/** Item em edição no preview; `allowZero` só existe na tela. */
export type StockOutReviewItem = Omit<StockOutItem, 'quantity'> & {
  quantity: number | string;
  allowZero?: boolean;
};

export type StockOutFormItem = Partial<StockOutReviewItem> &
  Pick<StockOutReviewItem, 'name' | 'quantity'>;

/**
 * Corpo determinístico: os mesmos dados geram o mesmo JSON, para que a
 * confirmação repetida reutilize a `Idempotency-Key`.
 */
export function buildStockOutPreviewPayload({
  items = [],
}: {
  items?: readonly StockOutFormItem[];
}): StockOutConfirmBody {
  return {
    items: items.map((item, index) => ({
      id: item.id || null,
      productId: item.productId || null,
      name: item.name,
      quantity: Number(item.quantity),
      unit: toStockUnit(item.unit),
      excluded: Boolean(item.excluded),
      allowZero: Boolean(item.allowZero),
      confidence: item.confidence ?? null,
      matchedExisting: Boolean(item.matchedExisting),
      availableQty: item.availableQty ?? null,
      warning: item.warning || null,
      sortOrder: index,
    })),
  };
}

export function buildStockOutParsePayload(formData: {
  text?: string | null;
}): StockOutParseTextRequest {
  return {
    text: String(formData.text || '').trim(),
  };
}
