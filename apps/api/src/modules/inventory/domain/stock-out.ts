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
import {
  InvalidItemCountError,
  StockOutNotDraftError,
  StockProductNotFoundError,
  UnlinkedItemError,
} from './errors.js';
import type { StockOutConfirmed, StockOutConfirmedItem } from './events.js';
import { Quantity, type StockUnit } from './quantity.js';
import type { StockBalance, StockChange } from './stock-balance.js';

export type StockOutSource = 'natural_language' | 'chat' | 'manual' | 'nudge';
export type StockOutWarning = 'product_not_found' | 'exceeds_stock';

/** Saldos atuais indexados pelo id do produto. */
export type Balances = ReadonlyMap<string, StockBalance>;

export interface StockOutItemInput extends DraftItemInput {
  quantity: Quantity;
  /** Autoriza zerar o produto na confirmação. Não é guardado. */
  allowZero?: boolean;
}

export interface StockOutItem extends DraftItem {
  readonly quantity: Quantity;
  readonly availableQty: Quantity | null;
  readonly warning: StockOutWarning | null;
}

export interface StockOutState {
  readonly id: string;
  readonly userId: string;
  readonly source: StockOutSource;
  readonly status: DraftStatus;
  readonly rawInput: string | null;
  readonly rawPayload: RawPayload;
  readonly errorMessage: string | null;
  readonly confirmedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly items: readonly StockOutItem[];
}

export interface StockOutDraftInput {
  userId: string;
  source: StockOutSource;
  items: readonly StockOutItemInput[];
  balances: Balances;
  now: Date;
  rawInput?: string | null;
  rawPayload?: RawPayload;
}

export interface StockOutConfirmation {
  items?: readonly StockOutItemInput[];
  balances: Balances;
  householdId: string | null;
  now: Date;
}

export interface StockOutConfirmationResult {
  readonly event: StockOutConfirmed;
  /** Uma variação por item incluído, na ordem dos itens. */
  readonly changes: readonly StockChange[];
}

/** Avalia cada item isoladamente contra o saldo do produto. */
function assess(
  productId: string | null,
  quantity: Quantity,
  balance: StockBalance | undefined,
): Pick<StockOutItem, 'availableQty' | 'warning'> {
  if (!productId || !balance) {
    return { availableQty: null, warning: 'product_not_found' };
  }
  const availableQty = balance.quantity;
  const exceeds = quantity.relabel(balance.unit).isGreaterThan(availableQty);
  return { availableQty, warning: exceeds ? 'exceeds_stock' : null };
}

export const MAX_STOCK_OUT_ITEMS = 200;

/** Quantidade de um item aberto sem valor: a usual sugerida ou 1. */
export const defaultQuantity = (
  suggested: Quantity | null | undefined,
  unit: StockUnit,
): Quantity =>
  suggested && !suggested.isZero
    ? suggested.relabel(unit)
    : Quantity.of(1, unit);

function buildStockOutItems(
  inputs: readonly StockOutItemInput[],
  balances: Balances,
) {
  if (!inputs.length || inputs.length > MAX_STOCK_OUT_ITEMS) {
    throw new InvalidItemCountError(MAX_STOCK_OUT_ITEMS);
  }
  return buildItems<StockOutItemInput, StockOutItem>(inputs, (input, base) => {
    const quantity = input.quantity.requirePositive();
    const balance = base.productId ? balances.get(base.productId) : undefined;
    return { ...base, quantity, ...assess(base.productId, quantity, balance) };
  });
}

/** Agregado de uma baixa de estoque. */
export class StockOut {
  private constructor(private state: StockOutState) {}

  static draft(input: StockOutDraftInput): StockOut {
    return new StockOut({
      id: newId(),
      userId: input.userId,
      source: input.source,
      status: 'draft',
      rawInput: input.rawInput ?? null,
      rawPayload: Object.freeze({ ...input.rawPayload }),
      errorMessage: null,
      confirmedAt: null,
      createdAt: input.now,
      updatedAt: input.now,
      items: buildStockOutItems(input.items, input.balances),
    });
  }

  static restore(state: StockOutState): StockOut {
    return new StockOut({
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

  get items(): readonly StockOutItem[] {
    return this.state.items;
  }

  snapshot(): StockOutState {
    return Object.freeze({ ...this.state });
  }

  edit(
    items: readonly StockOutItemInput[],
    balances: Balances,
    now: Date,
  ): void {
    this.assertDraft('edit');
    this.state = {
      ...this.state,
      items: buildStockOutItems(items, balances),
      updatedAt: now,
    };
  }

  /** Aplica os itens em sequência sobre os saldos atuais. */
  confirm(confirmation: StockOutConfirmation): StockOutConfirmationResult {
    this.assertDraft('confirm');
    const { balances, now } = confirmation;
    const inputs: readonly StockOutItemInput[] =
      confirmation.items ?? this.state.items;
    const reviewed = buildStockOutItems(inputs, balances);
    requireIncluded(reviewed);

    const current = new Map(balances);
    const changes: StockChange[] = [];
    const confirmed: StockOutConfirmedItem[] = [];

    const items = reviewed.map((item, index) => {
      if (item.excluded) return item;
      const { productId, name } = item;
      if (!productId) throw new UnlinkedItemError(name);
      const balance = current.get(productId);
      if (!balance) throw new StockProductNotFoundError(productId, name);

      const change = balance.decrease(item.quantity.relabel(balance.unit), {
        allowZero: inputs[index]?.allowZero ?? false,
        itemName: name,
      });
      current.set(productId, change.balance);
      changes.push(change);
      confirmed.push(
        Object.freeze({
          itemId: item.id,
          productId,
          name,
          quantity: change.movement?.quantity ?? Quantity.zero(balance.unit),
        }),
      );
      // Guarda o saldo real no momento em que o item foi aplicado.
      return Object.freeze({
        ...item,
        ...assess(productId, item.quantity, balance),
      });
    });

    this.state = {
      ...this.state,
      items: Object.freeze(items),
      status: 'confirmed',
      confirmedAt: now,
      updatedAt: now,
    };
    return {
      event: Object.freeze({
        type: 'StockOutConfirmed',
        stockOutId: this.state.id,
        userId: this.state.userId,
        householdId: confirmation.householdId,
        occurredAt: now,
        items: Object.freeze(confirmed),
      }),
      changes: Object.freeze(changes),
    };
  }

  cancel(now: Date): void {
    this.assertDraft('cancel');
    this.state = { ...this.state, status: 'cancelled', updatedAt: now };
  }

  /** Recusa cedo uma alteração em baixa que não é rascunho. */
  assertDraft(action: DraftAction): void {
    assertDraft(
      this.state.status,
      () => new StockOutNotDraftError(this.state.id, action),
    );
  }
}
