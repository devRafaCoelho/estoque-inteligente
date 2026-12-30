import type {
  ConsumptionSignals,
  OutMovement,
} from '../../domain/consumption-estimate.js';
import type { Quantity } from '../../domain/quantity.js';
import type { InventoryScope } from '../../domain/scope.js';
import type {
  AuditOrigin,
  StockBalance,
  StockChange,
} from '../../domain/stock-balance.js';

export interface LedgerContext {
  readonly origin: AuditOrigin;
  readonly note?: string | null;
  readonly intakeId?: string | null;
  readonly stockOutId?: string | null;
}

export interface StoredMovement {
  readonly id: string;
  readonly productId: string;
  readonly userId: string;
  readonly type: 'in' | 'out' | 'adjust';
  readonly quantity: Quantity;
  readonly before: Quantity;
  readonly after: Quantity;
  readonly note: string | null;
  readonly createdAt: Date;
}

export interface StatsUpdate {
  readonly productId: string;
  readonly avgWeeklyUsage: number | null;
  readonly consumptionCycleDays: number;
}

/** Razão do estoque. Toda operação respeita o escopo do produto. */
export interface StockLedger {
  /** Lê os saldos sem travá-los. Ausentes ficam de fora. */
  read(
    scope: InventoryScope,
    productIds: readonly string[],
  ): Promise<Map<string, StockBalance>>;

  /** Trava os saldos até o fim da unidade de trabalho. Ausentes ficam de fora. */
  lock(
    scope: InventoryScope,
    productIds: readonly string[],
  ): Promise<Map<string, StockBalance>>;

  /** Grava saldos e movimentações, na ordem recebida. */
  save(
    scope: InventoryScope,
    changes: readonly StockChange[],
    context: LedgerContext,
  ): Promise<void>;

  /** Movimentações de todos os membros, da mais recente para a mais antiga. */
  recentMovements(
    scope: InventoryScope,
    productId: string,
    limit: number,
  ): Promise<StoredMovement[]>;

  /** Até `limit` saídas mais recentes de cada produto. */
  recentOuts(
    scope: InventoryScope,
    productIds: readonly string[],
    limit: number,
  ): Promise<Map<string, OutMovement[]>>;

  /** Última saída feita por qualquer membro do escopo. */
  lastOutAt(scope: InventoryScope): Promise<Date | null>;

  /** Sem `productIds`, devolve todos os produtos ativos do escopo. */
  consumptionSignals(
    scope: InventoryScope,
    productIds?: readonly string[],
  ): Promise<ConsumptionSignals[]>;

  saveConsumptionStats(
    scope: InventoryScope,
    stats: readonly StatsUpdate[],
  ): Promise<void>;
}
export const STOCK_LEDGER = Symbol('STOCK_LEDGER');
