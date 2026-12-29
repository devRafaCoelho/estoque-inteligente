import { randomUUID } from 'node:crypto';
import type { Clock } from '../src/modules/inventory/application/ports/clock.js';
import type {
  LedgerContext,
  StatsUpdate,
  StockLedger,
  StoredMovement,
} from '../src/modules/inventory/application/ports/stock-ledger.js';
import type { UnitOfWork } from '../src/modules/inventory/application/ports/unit-of-work.js';
import { ApplyStockChanges } from '../src/modules/inventory/application/use-cases/apply-stock-changes.js';
import { EstimateConsumption } from '../src/modules/inventory/application/use-cases/estimate-consumption.js';
import type {
  ConsumptionSignals,
  OutMovement,
} from '../src/modules/inventory/domain/consumption-estimate.js';
import {
  Quantity,
  type StockUnit,
} from '../src/modules/inventory/domain/quantity.js';
import {
  inventoryScope,
  type InventoryScope,
} from '../src/modules/inventory/domain/scope.js';
import {
  StockBalance,
  type AuditOrigin,
  type StockChange,
} from '../src/modules/inventory/domain/stock-balance.js';

export class FixedClock implements Clock {
  constructor(private current = new Date('2026-12-01T12:00:00Z')) {}

  now(): Date {
    return this.current;
  }

  advanceDays(days: number): void {
    this.current = new Date(this.current.getTime() + days * 86_400_000);
  }
}

export class InMemoryUnitOfWork implements UnitOfWork {
  constructor(private readonly ledger: InMemoryStockLedger) {}

  async run<T>(work: () => Promise<T>): Promise<T> {
    const restore = this.ledger.checkpoint();
    try {
      return await work();
    } catch (error) {
      restore();
      throw error;
    }
  }
}

interface FakeProduct {
  owner: InventoryScope;
  balance: StockBalance;
  stats?: StatsUpdate;
}

interface FakeState {
  products: Map<string, FakeProduct>;
  movements: StoredMovement[];
  audits: { productId: string; actorId: string; origin: AuditOrigin }[];
}

const visible = (owner: InventoryScope, scope: InventoryScope) =>
  scope.householdId
    ? owner.householdId === scope.householdId
    : owner.householdId === null && owner.userId === scope.userId;

export class InMemoryStockLedger implements StockLedger {
  private state: FakeState = { products: new Map(), movements: [], audits: [] };

  constructor(private readonly clock: Clock) {}

  add(owner: InventoryScope, quantity: number, unit: StockUnit = 'un'): string {
    const id = randomUUID();
    this.state.products.set(id, {
      owner,
      balance: StockBalance.of(id, Quantity.of(quantity, unit)),
    });
    return id;
  }

  balanceOf(id: string): number | undefined {
    return this.state.products.get(id)?.balance.quantity.value;
  }

  statsOf(id: string): StatsUpdate | undefined {
    return this.state.products.get(id)?.stats;
  }

  get movements(): readonly StoredMovement[] {
    return this.state.movements;
  }

  get audits(): readonly FakeState['audits'][number][] {
    return this.state.audits;
  }

  checkpoint(): () => void {
    const saved: FakeState = {
      products: new Map(
        [...this.state.products].map(([id, p]) => [id, { ...p }]),
      ),
      movements: [...this.state.movements],
      audits: [...this.state.audits],
    };
    return () => {
      this.state = saved;
    };
  }

  private find(scope: InventoryScope, id: string): FakeProduct | undefined {
    const product = this.state.products.get(id);
    return product && visible(product.owner, scope) ? product : undefined;
  }

  async lock(
    scope: InventoryScope,
    productIds: readonly string[],
  ): Promise<Map<string, StockBalance>> {
    const found = new Map<string, StockBalance>();
    for (const id of productIds) {
      const product = this.find(scope, id);
      if (product) found.set(id, product.balance);
    }
    return found;
  }

  async save(
    scope: InventoryScope,
    changes: readonly StockChange[],
    context: LedgerContext,
  ): Promise<void> {
    for (const { balance, before, movement } of changes) {
      const product = this.find(scope, balance.productId);
      if (!product) throw new Error('missing product');
      product.balance = balance;
      if (before.thousandths !== balance.quantity.thousandths) {
        this.state.audits.push({
          productId: balance.productId,
          actorId: scope.userId,
          origin: context.origin,
        });
      }
      if (movement) {
        this.state.movements.push({
          ...movement,
          id: randomUUID(),
          userId: scope.userId,
          note: context.note ?? null,
          createdAt: this.clock.now(),
        });
      }
    }
  }

  async recentMovements(
    scope: InventoryScope,
    productId: string,
    limit: number,
  ): Promise<StoredMovement[]> {
    if (!this.find(scope, productId)) return [];
    return this.state.movements
      .filter((m) => m.productId === productId)
      .reverse()
      .slice(0, limit);
  }

  async recentOuts(
    scope: InventoryScope,
    productIds: readonly string[],
    limit: number,
  ): Promise<Map<string, OutMovement[]>> {
    const result = new Map<string, OutMovement[]>();
    for (const id of productIds) {
      if (!this.find(scope, id)) continue;
      const outs = this.state.movements
        .filter((m) => m.productId === id && m.type === 'out')
        .slice(-limit)
        .map((m) => ({ quantity: m.quantity.value, at: m.createdAt }));
      if (outs.length) result.set(id, outs);
    }
    return result;
  }

  async consumptionSignals(
    scope: InventoryScope,
    productIds?: readonly string[],
  ): Promise<ConsumptionSignals[]> {
    return [...this.state.products.values()]
      .filter(
        (p) =>
          visible(p.owner, scope) &&
          (!productIds || productIds.includes(p.balance.productId)),
      )
      .map(({ balance, stats }) => ({
        productId: balance.productId,
        quantity: balance.quantity,
        lastConsumedAt: null,
        avgWeeklyUsage: stats?.avgWeeklyUsage ?? null,
        consumptionCycleDays: stats?.consumptionCycleDays ?? null,
        repurchaseDays: null,
      }));
  }

  async saveConsumptionStats(
    scope: InventoryScope,
    stats: readonly StatsUpdate[],
  ): Promise<void> {
    for (const update of stats) {
      const product = this.find(scope, update.productId);
      if (product) product.stats = update;
    }
  }
}

export function inventoryFakes() {
  const scope = inventoryScope(randomUUID(), null);
  const clock = new FixedClock();
  const ledger = new InMemoryStockLedger(clock);
  const uow = new InMemoryUnitOfWork(ledger);
  const estimates = new EstimateConsumption(ledger, clock);
  const apply = new ApplyStockChanges(uow, ledger, estimates);
  return { scope, clock, ledger, uow, estimates, apply };
}
