import { EmptyConfirmationError, type InventoryError } from './errors.js';

export type DraftStatus = 'draft' | 'confirmed' | 'cancelled';
export type DraftAction = 'edit' | 'confirm' | 'cancel';

/** Metadados da leitura original, preservados como vieram. */
export type RawPayload = Readonly<Record<string, unknown>>;

export const newId = (): string => crypto.randomUUID();

/** Só rascunhos mudam; confirmados e cancelados são imutáveis. */
export function assertDraft(
  status: DraftStatus,
  error: () => InventoryError,
): void {
  if (status !== 'draft') throw error();
}

export function requireIncluded<T extends { excluded: boolean }>(
  items: readonly T[],
): T[] {
  const included = items.filter((item) => !item.excluded);
  if (!included.length) throw new EmptyConfirmationError();
  return included;
}

/** Campos comuns aos itens de entrada e de baixa. */
export interface DraftItemInput {
  id?: string | null;
  productId?: string | null;
  name: string;
  confidence?: number | null;
  matchedExisting?: boolean;
  excluded?: boolean;
  sortOrder?: number;
}

export interface DraftItem {
  readonly id: string;
  readonly productId: string | null;
  readonly name: string;
  readonly confidence: number | null;
  readonly matchedExisting: boolean;
  readonly excluded: boolean;
  readonly sortOrder: number;
}

/** Normaliza os itens e garante ids distintos dentro do rascunho. */
export function buildItems<I extends DraftItemInput, T extends DraftItem>(
  inputs: readonly I[],
  build: (input: I, base: DraftItem) => T,
): readonly T[] {
  const used = new Set<string>();
  return Object.freeze(
    inputs.map((input, index) => {
      const id = input.id && !used.has(input.id) ? input.id : newId();
      used.add(id);
      const productId = input.productId || null;
      return Object.freeze(
        build(input, {
          id,
          productId,
          name: input.name,
          confidence: input.confidence ?? null,
          matchedExisting: Boolean(productId || input.matchedExisting),
          excluded: Boolean(input.excluded),
          sortOrder: input.sortOrder ?? index,
        }),
      );
    }),
  );
}
