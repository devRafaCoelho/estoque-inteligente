import {
  InvalidItemCountError,
  StockOutNotFoundError,
  StockProductNotFoundError,
} from '../domain/errors.js';
import type { InventoryScope } from '../domain/scope.js';
import type { StockBalance } from '../domain/stock-balance.js';
import {
  MAX_STOCK_OUT_ITEMS,
  StockOut,
  type StockOutDraftInput,
  type StockOutItemInput,
} from '../domain/stock-out.js';
import type { Clock } from './ports/clock.js';
import type { InventoryLogger } from './ports/inventory-logger.js';
import type { StockLedger } from './ports/stock-ledger.js';
import type { StockOutRepository } from './ports/stock-out-repository.js';
import type { UnitOfWork } from './ports/unit-of-work.js';

export function foundStockOut(stockOut: StockOut | null): StockOut {
  if (!stockOut) throw new StockOutNotFoundError();
  return stockOut;
}

export function assertItemCount(items: readonly unknown[]): void {
  if (!items.length || items.length > MAX_STOCK_OUT_ITEMS) {
    throw new InvalidItemCountError(MAX_STOCK_OUT_ITEMS);
  }
}

/** Ids distintos dos produtos ligados aos itens. */
export const linkedIds = (
  items: readonly { productId?: string | null }[],
): string[] => [
  ...new Set(items.flatMap((i) => (i.productId ? [i.productId] : []))),
];

/** Saldos atuais, recusando produtos fora do escopo. */
export async function requireBalances(
  ledger: StockLedger,
  scope: InventoryScope,
  ids: readonly string[],
): Promise<Map<string, StockBalance>> {
  const balances = ids.length
    ? await ledger.read(scope, ids)
    : new Map<string, StockBalance>();
  const missing = ids.find((id) => !balances.has(id));
  if (missing) throw new StockProductNotFoundError(missing);
  return balances;
}

/** Mantém só os ids de item que pertencem ao rascunho. */
export function ownItems(
  stockOut: StockOut,
  items: readonly StockOutItemInput[],
): StockOutItemInput[] {
  const own = new Set(stockOut.items.map((item) => item.id));
  return items.map((item) => ({
    ...item,
    id: item.id && own.has(item.id) ? item.id : null,
  }));
}

type DraftFields = Omit<StockOutDraftInput, 'userId' | 'now'>;

/** Grava um rascunho novo, qualquer que seja a origem. */
export class StockOutDrafter {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly stockOuts: StockOutRepository,
    private readonly clock: Clock,
    private readonly logger: InventoryLogger,
  ) {}

  async draft(
    scope: InventoryScope,
    fields: DraftFields,
    discardedCount = 0,
  ): Promise<StockOut> {
    const stockOut = StockOut.draft({
      ...fields,
      userId: scope.userId,
      now: this.clock.now(),
    });
    await this.uow.run(() => this.stockOuts.create(stockOut));
    const parser = fields.rawPayload?.parser;
    this.logger.stockOutDrafted({
      source: fields.source,
      parser: typeof parser === 'string' ? parser : fields.source,
      itemCount: stockOut.items.length,
      discardedCount,
    });
    return stockOut;
  }
}
