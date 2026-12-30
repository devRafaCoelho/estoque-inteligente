import type { IntakeItem, IntakeParseTextRequest } from '@estoque/contracts';
import { toProductCategory, toStockUnit } from '../../../shared/api/catalog';
import type { IntakeConfirmBody } from '../../../shared/api/inventory';
import { toOptionalNumber } from '../../../shared/lib/form';

type NumberInput = number | string | null;

/** Item em edição no preview: números podem estar como texto digitado. */
export type IntakeReviewItem = Omit<IntakeItem, 'quantity' | 'unitPrice'> & {
  quantity: number | string;
  unitPrice: NumberInput;
  availableQty: number | null;
};

export type IntakeFormItem = Partial<
  Omit<IntakeReviewItem, 'id' | 'quantity' | 'confidence'>
> & {
  id?: string | null;
  quantity?: NumberInput;
  confidence?: NumberInput;
};

export interface IntakePreviewForm {
  storeName?: string | null;
  items?: readonly IntakeFormItem[];
  defaultCategory?: string;
}

/**
 * Corpo determinístico: os mesmos dados geram o mesmo JSON, para que a
 * confirmação repetida reutilize a `Idempotency-Key`.
 */
export function buildIntakePreviewPayload({
  storeName,
  items = [],
  defaultCategory = 'other',
}: IntakePreviewForm): IntakeConfirmBody {
  return {
    storeName: String(storeName || '').trim() || null,
    items: items.map((item, index) => {
      const quantity = Number(item.quantity);
      const unitPrice = toOptionalNumber(item.unitPrice);

      return {
        id: item.id || null,
        productId: item.productId || null,
        name: String(item.name || '').trim(),
        quantity: Number.isFinite(quantity) ? quantity : 0,
        unit: toStockUnit(item.unit),
        category: toProductCategory(item.category || defaultCategory),
        unitPrice: unitPrice !== null && unitPrice >= 0 ? unitPrice : null,
        excluded: Boolean(item.excluded),
        confidence: toOptionalNumber(item.confidence),
        matchedExisting: Boolean(item.matchedExisting),
        sortOrder: index,
      };
    }),
  };
}

export function buildIntakeParsePayload(formData: {
  text?: string | null;
}): IntakeParseTextRequest {
  return {
    text: String(formData.text || '').trim(),
  };
}
