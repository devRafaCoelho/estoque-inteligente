import type { ProductDetail } from '@estoque/contracts';
import {
  toProductCategory,
  toStockUnit,
  type ProductCreateBody,
  type ProductUpdateBody,
} from '../../../shared/api/catalog';
import { toOptionalNumber } from '../../../shared/lib/form';
import type { ProductFormValues } from './productSchema';

export const PRODUCT_FORM_DEFAULT_VALUES: ProductFormValues = {
  name: '',
  category: '',
  quantity: 0,
  unit: '',
  minQuantity: 0,
  avgUnitPrice: null,
  repurchaseDays: null,
  notes: '',
};

/** Item da lista do cadastro manual; `quantity` vira rascunho de entrada. */
export interface StagedProduct {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  minQuantity: number;
  avgUnitPrice: number | null;
  repurchaseDays: number | null;
  notes: string;
}

type ProductFormInput = Omit<ProductFormValues, 'quantity'>;

/** Mantém o tipo inicial do campo, para o formulário detectar alterações. */
export const keepNumberInput = (value: string | number | null) =>
  value === '' || value == null ? '' : Number(value);

export const keepOptionalNumberInput = (value: string | number | null) =>
  toOptionalNumber(value);

function normalizeRepurchaseDays(value: ProductFormValues['repurchaseDays']) {
  const days = toOptionalNumber(value);
  return days !== null && days >= 1 ? Math.trunc(days) : null;
}

function normalizeAvgUnitPrice(value: ProductFormValues['avgUnitPrice']) {
  const price = toOptionalNumber(value);
  return price !== null && price >= 0 ? price : null;
}

export function toStagedProduct(
  id: string,
  formData: ProductFormValues,
): StagedProduct {
  return {
    id,
    name: formData.name.trim(),
    category: formData.category,
    quantity: Number(formData.quantity),
    unit: formData.unit,
    minQuantity: Number(formData.minQuantity),
    avgUnitPrice: normalizeAvgUnitPrice(formData.avgUnitPrice),
    repurchaseDays: normalizeRepurchaseDays(formData.repurchaseDays),
    notes: formData.notes,
  };
}

/** O saldo fica de fora: só muda por rascunho confirmado (ADR-0032). */
export function buildCreateProductPayload(
  formData: ProductFormInput,
): ProductCreateBody {
  return {
    name: formData.name.trim(),
    category: toProductCategory(formData.category),
    unit: toStockUnit(formData.unit),
    minQuantity: Number(formData.minQuantity),
    avgUnitPrice: normalizeAvgUnitPrice(formData.avgUnitPrice),
    repurchaseDays: normalizeRepurchaseDays(formData.repurchaseDays),
    notes: formData.notes,
  };
}

export function buildUpdateProductPayload(
  formData: ProductFormInput,
): ProductUpdateBody {
  return buildCreateProductPayload(formData);
}

export function buildCreateProductsBatchPayload(
  stagedItems: readonly ProductFormInput[] = [],
): ProductCreateBody[] {
  return stagedItems.map((item) => buildCreateProductPayload(item));
}

export function productToFormValues(
  product: ProductDetail | StagedProduct | null,
): ProductFormValues {
  if (!product) return { ...PRODUCT_FORM_DEFAULT_VALUES, quantity: '' };
  return {
    name: product.name,
    category: product.category,
    quantity: product.quantity,
    unit: product.unit,
    minQuantity: product.minQuantity,
    avgUnitPrice: product.avgUnitPrice,
    repurchaseDays: product.repurchaseDays,
    notes: product.notes ?? '',
  };
}
