import {
  assertDraft,
  buildItems,
  newId,
  requireIncluded,
  type DraftAction,
  type DraftItem,
  type DraftItemInput,
  type DraftStatus,
  type RawPayload,
} from './draft-status.js';
import { IntakeNotDraftError, InvalidItemCountError } from './errors.js';
import type { IntakeConfirmed } from './events.js';
import type { Money } from './money.js';
import type { ProductCategory, Quantity } from './quantity.js';

export type IntakeSource =
  'natural_language' | 'nf_qr' | 'receipt_photo' | 'manual' | 'chat';

export interface IntakeItemInput extends DraftItemInput {
  quantity: Quantity;
  category?: ProductCategory | null;
  unitPrice?: Money | null;
}

export interface IntakeItem extends DraftItem {
  readonly quantity: Quantity;
  readonly category: ProductCategory | null;
  readonly unitPrice: Money | null;
}

export interface IntakeState {
  readonly id: string;
  readonly userId: string;
  readonly source: IntakeSource;
  readonly status: DraftStatus;
  readonly rawInput: string | null;
  readonly rawPayload: RawPayload;
  readonly accessKey: string | null;
  readonly stateCode: string | null;
  readonly storeName: string | null;
  readonly errorMessage: string | null;
  readonly confirmedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly items: readonly IntakeItem[];
}

export interface IntakeDraftInput {
  userId: string;
  source: IntakeSource;
  items: readonly IntakeItemInput[];
  now: Date;
  storeName?: string | null;
  rawInput?: string | null;
  rawPayload?: RawPayload;
  accessKey?: string | null;
  stateCode?: string | null;
}

export interface IntakeRevision {
  items: readonly IntakeItemInput[];
  /** Ausente mantém a loja atual. */
  storeName?: string | null;
}

export interface IntakeConfirmation extends Partial<IntakeRevision> {
  now: Date;
  householdId: string | null;
  purchasedAt?: Date | null;
  /** Produto resolvido para cada item incluído, na ordem dos itens. */
  resolvedProductIds?: readonly string[];
}

export const MAX_INTAKE_ITEMS = 200;

function buildIntakeItems(inputs: readonly IntakeItemInput[]) {
  if (!inputs.length || inputs.length > MAX_INTAKE_ITEMS) {
    throw new InvalidItemCountError(MAX_INTAKE_ITEMS);
  }
  return buildItems<IntakeItemInput, IntakeItem>(inputs, (input, base) => ({
    ...base,
    quantity: input.quantity.requirePositive(),
    category: input.category || 'other',
    unitPrice: input.unitPrice ?? null,
  }));
}

const fingerprint = (items: readonly IntakeItem[]) =>
  items
    .filter((item) => !item.excluded)
    .map((item) =>
      JSON.stringify([
        item.name.trim(),
        item.quantity.thousandths,
        item.quantity.unit,
        item.category || 'other',
        item.productId?.toLowerCase() ?? null,
      ]),
    )
    .sort()
    .join('\n');

/** Se a revisão mudou o que foi interpretado. Ordem e preço não contam. */
export const wasCorrected = (
  before: readonly IntakeItem[],
  after: readonly IntakeItem[],
): boolean => fingerprint(before) !== fingerprint(after);

/** Agregado de uma entrada de estoque. */
export class Intake {
  private constructor(private state: IntakeState) {}

  static draft(input: IntakeDraftInput): Intake {
    return new Intake({
      id: newId(),
      userId: input.userId,
      source: input.source,
      status: 'draft',
      rawInput: input.rawInput ?? null,
      rawPayload: Object.freeze({ ...input.rawPayload }),
      accessKey: input.accessKey ?? null,
      stateCode: input.stateCode ?? null,
      storeName: input.storeName || null,
      errorMessage: null,
      confirmedAt: null,
      createdAt: input.now,
      updatedAt: input.now,
      items: buildIntakeItems(input.items),
    });
  }

  /** Reidrata uma entrada gravada, sem reaplicar as regras de criação. */
  static restore(state: IntakeState): Intake {
    return new Intake({
      ...state,
      items: Object.freeze(
        state.items.map((item) => Object.freeze({ ...item })),
      ),
    });
  }

  get id(): string {
    return this.state.id;
  }

  get status(): DraftStatus {
    return this.state.status;
  }

  get storeName(): string | null {
    return this.state.storeName;
  }

  get items(): readonly IntakeItem[] {
    return this.state.items;
  }

  snapshot(): IntakeState {
    return Object.freeze({ ...this.state });
  }

  edit(revision: IntakeRevision, now: Date): void {
    this.assertDraft('edit');
    this.state = {
      ...this.state,
      ...this.revise(revision),
      updatedAt: now,
    };
  }

  /** Revisa os itens e devolve os incluídos, antes de resolver produtos. */
  review(revision: Partial<IntakeRevision>, now: Date): IntakeItem[] {
    this.assertDraft('confirm');
    const revised = this.revise(revision);
    const included = requireIncluded(revised.items);
    this.state = { ...this.state, ...revised, updatedAt: now };
    return included;
  }

  confirm(confirmation: IntakeConfirmation): IntakeConfirmed {
    this.assertDraft('confirm');
    const { items, storeName } = this.revise(confirmation);
    const included = requireIncluded(items);
    const { now, resolvedProductIds } = confirmation;

    const event: IntakeConfirmed = Object.freeze({
      type: 'IntakeConfirmed',
      intakeId: this.state.id,
      userId: this.state.userId,
      householdId: confirmation.householdId,
      storeName,
      purchasedAt: confirmation.purchasedAt ?? now,
      occurredAt: now,
      items: Object.freeze(
        included.map((item, index) =>
          Object.freeze({
            itemId: item.id,
            productId: resolvedProductIds?.[index] ?? item.productId,
            name: item.name,
            quantity: item.quantity,
            category: item.category || 'other',
            unitPrice: item.unitPrice,
            total: item.unitPrice?.multiply(item.quantity) ?? null,
          }),
        ),
      ),
    });

    this.state = {
      ...this.state,
      items,
      storeName,
      status: 'confirmed',
      confirmedAt: now,
      updatedAt: now,
    };
    return event;
  }

  cancel(now: Date): void {
    this.assertDraft('cancel');
    this.state = { ...this.state, status: 'cancelled', updatedAt: now };
  }

  private revise({ items, storeName }: Partial<IntakeRevision>) {
    return {
      items: items ? buildIntakeItems(items) : this.state.items,
      storeName:
        storeName === undefined ? this.state.storeName : storeName || null,
    };
  }

  /** Recusa cedo uma alteração em entrada que não é rascunho. */
  assertDraft(action: DraftAction): void {
    assertDraft(
      this.state.status,
      () => new IntakeNotDraftError(this.state.id, action),
    );
  }
}
