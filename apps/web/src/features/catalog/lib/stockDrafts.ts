import type { Product, ProductBatchError } from '@estoque/contracts';
import { z } from 'zod';
import { toProductCategory, toStockUnit } from '../../../shared/api/catalog';
import type {
  IntakeCreateBody,
  IntakeItemBody,
  StockOutCreateBody,
} from '../../../shared/api/inventory';

export type DraftProduct = Pick<
  Product,
  'id' | 'name' | 'unit' | 'category' | 'quantity'
>;
export type ConsumeSource = NonNullable<StockOutCreateBody['source']>;

export type StockDraftPlan =
  | { kind: 'intake'; body: IntakeCreateBody }
  | { kind: 'stockOut'; body: StockOutCreateBody };

interface StagedQuantity {
  name: string;
  quantity: number;
}

/** Mesma comparação de nomes usada pela API no cadastro em lote. */
export function normalizeProductName(name: string): string {
  return name.trim().toLowerCase();
}

/** O estoque guarda três casas decimais. */
export function roundQuantity(value: number): number {
  // `toPrecision` remove o ruído de ponto flutuante antes de arredondar.
  const scaled = Number((Math.abs(value) * 1000).toPrecision(15));
  const rounded = Math.round(scaled) / 1000;
  return value < 0 && rounded > 0 ? -rounded : rounded;
}

function toIntakeItem(product: DraftProduct, quantity: number): IntakeItemBody {
  return {
    productId: product.id,
    name: product.name,
    quantity,
    unit: toStockUnit(product.unit),
    category: toProductCategory(product.category),
    matchedExisting: true,
  };
}

export const hasStagedQuantity = (items: readonly StagedQuantity[]) =>
  items.some((item) => roundQuantity(item.quantity) > 0);

/** Rascunho de entrada para repor um produto que já existe. */
export function planRestock(
  product: DraftProduct,
  quantity: number,
  unitPrice?: number | null,
): IntakeCreateBody | null {
  const rounded = roundQuantity(quantity);
  if (rounded <= 0) return null;
  const item = toIntakeItem(product, rounded);
  return {
    items: [
      unitPrice != null && Number.isFinite(unitPrice)
        ? { ...item, unitPrice }
        : item,
    ],
  };
}

/** Rascunho de entrada para os produtos criados com quantidade informada. */
export function planInitialIntake(
  staged: readonly StagedQuantity[],
  created: readonly DraftProduct[],
): IntakeCreateBody | null {
  const quantities = new Map<string, number>();
  for (const item of staged) {
    const key = normalizeProductName(item.name);
    if (!quantities.has(key)) quantities.set(key, roundQuantity(item.quantity));
  }

  const items = created.flatMap((product) => {
    const quantity = quantities.get(normalizeProductName(product.name)) ?? 0;
    return quantity > 0 ? [toIntakeItem(product, quantity)] : [];
  });
  return items.length ? { items } : null;
}

/** Mantém na lista só os itens recusados, para não recriar os demais. */
export function failedStagedItems<T>(
  staged: readonly T[],
  errors: readonly Pick<ProductBatchError, 'index'>[],
): T[] {
  const failed = new Set(errors.map((entry) => entry.index));
  return staged.filter((_, index) => failed.has(index));
}

export function consumeSourceFor(searchParams: URLSearchParams): ConsumeSource {
  return searchParams.get('baixa') === '1' ? 'nudge' : 'manual';
}

const ConsumeLocationStateSchema = z.object({
  suggestedQuantity: z.unknown().optional(),
});

function positiveOrNull(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function resolveSuggestedConsume(
  searchParams: URLSearchParams,
  locationState: unknown,
): number | null {
  const state = ConsumeLocationStateSchema.safeParse(locationState).data;
  return (
    positiveOrNull(searchParams.get('qty')) ??
    positiveOrNull(state?.suggestedQuantity)
  );
}

export function planConsumption(
  product: Pick<Product, 'id'>,
  quantity: number,
  source: ConsumeSource = 'manual',
): StockOutCreateBody {
  return {
    source,
    items: [{ productId: product.id, quantity: roundQuantity(quantity) }],
  };
}

export function planMarkOut(
  product: Pick<Product, 'id' | 'quantity'>,
): StockOutCreateBody | null {
  if (product.quantity <= 0) return null;
  return {
    source: 'manual',
    items: [{ productId: product.id, quantity: product.quantity }],
  };
}

/**
 * Correção de saldo na edição. `shownQuantity` é o saldo exibido ao abrir o
 * formulário: se a pessoa não o alterou, nenhum rascunho é aberto.
 */
export function planQuantityAdjustment(
  saved: DraftProduct,
  targetQuantity: number,
  shownQuantity: number = saved.quantity,
): StockDraftPlan | null {
  if (roundQuantity(targetQuantity - shownQuantity) === 0) return null;

  const difference = roundQuantity(targetQuantity - saved.quantity);
  if (difference > 0) {
    return {
      kind: 'intake',
      body: { items: [toIntakeItem(saved, difference)] },
    };
  }
  if (difference < 0) {
    return {
      kind: 'stockOut',
      body: planConsumption(saved, -difference, 'manual'),
    };
  }
  return null;
}
