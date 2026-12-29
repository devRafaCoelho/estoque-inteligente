import { ConfirmIntake } from '../src/modules/inventory/application/use-cases/confirm-intake.js';
import { Confirmer } from '../src/modules/inventory/application/confirmation.js';
import { ConfirmStockOut } from '../src/modules/inventory/application/use-cases/confirm-stock-out.js';
import type {
  IdempotencyClaim,
  IdempotencyGuard,
} from '../src/modules/inventory/application/ports/idempotency-guard.js';
import type {
  PurchaseRecorder,
  PurchaseToRecord,
} from '../src/modules/inventory/application/ports/purchase-recorder.js';
import {
  IdempotencyKeyReusedError,
  IntakeNotDraftError,
  StockOutNotDraftError,
} from '../src/modules/inventory/domain/errors.js';
import { QuickStockOut } from '../src/modules/inventory/application/quick-stock-out.js';
import { QuickConsume } from '../src/modules/inventory/application/use-cases/quick-consume.js';
import { QuickMarkOut } from '../src/modules/inventory/application/use-cases/quick-mark-out.js';
import type { StockAlerts } from '../src/modules/inventory/application/ports/stock-alerts.js';
import { CancelStockOut } from '../src/modules/inventory/application/use-cases/cancel-stock-out.js';
import { ClearStockOutDrafts } from '../src/modules/inventory/application/use-cases/clear-stock-out-drafts.js';
import { CreateStockOutDraft } from '../src/modules/inventory/application/use-cases/create-stock-out-draft.js';
import { GetStockOut } from '../src/modules/inventory/application/use-cases/get-stock-out.js';
import { ListStockOuts } from '../src/modules/inventory/application/use-cases/list-stock-outs.js';
import { UpdateStockOut } from '../src/modules/inventory/application/use-cases/update-stock-out.js';
import { StockOutDrafter } from '../src/modules/inventory/application/stock-out-drafts.js';
import {
  StockOut,
  type StockOutState,
} from '../src/modules/inventory/domain/stock-out.js';
import type {
  StockOutPage,
  StockOutRepository,
} from '../src/modules/inventory/application/ports/stock-out-repository.js';
import type {
  ParseIntent,
  TextParser,
} from '../src/modules/inventory/application/ports/text-parser.js';
import { randomUUID } from 'node:crypto';
import type { DraftStatus } from '../src/modules/inventory/domain/draft-status.js';
import {
  Intake,
  type IntakeState,
} from '../src/modules/inventory/domain/intake.js';
import { createMatcher } from '../src/modules/inventory/domain/product-matching.js';
import type {
  IntakePage,
  IntakeRepository,
} from '../src/modules/inventory/application/ports/intake-repository.js';
import type { InventoryLogger } from '../src/modules/inventory/application/ports/inventory-logger.js';
import type {
  CatalogProduct,
  IntakeProductDetails,
  IntakeProductRequest,
  ProductCatalog,
} from '../src/modules/inventory/application/ports/product-catalog.js';
import type { ProductMatcher } from '../src/modules/inventory/application/ports/product-matcher.js';
import { CancelIntake } from '../src/modules/inventory/application/use-cases/cancel-intake.js';
import { ClearIntakeDrafts } from '../src/modules/inventory/application/use-cases/clear-intake-drafts.js';
import { CreateManualIntake } from '../src/modules/inventory/application/use-cases/create-manual-intake.js';
import { GetIntake } from '../src/modules/inventory/application/use-cases/get-intake.js';
import { ListIntakes } from '../src/modules/inventory/application/use-cases/list-intakes.js';
import { UpdateIntake } from '../src/modules/inventory/application/use-cases/update-intake.js';
import { IntakeDrafter } from '../src/modules/inventory/application/intake-drafter.js';
import { NfCollectionError } from '../src/modules/inventory/domain/errors.js';
import type { NfCollector } from '../src/modules/inventory/application/ports/nf-collector.js';
import type {
  NfAttempt,
  NfCollectorLog,
} from '../src/modules/inventory/application/ports/nf-collector-log.js';
import type { NfCollectorRegistry } from '../src/modules/inventory/application/ports/nf-collector-registry.js';
import { ParseNfQr } from '../src/modules/inventory/application/use-cases/parse-nf-qr.js';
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

  add(
    owner: InventoryScope,
    quantity: number,
    unit: StockUnit = 'un',
    id: string = randomUUID(),
  ): string {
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

  read(scope: InventoryScope, productIds: readonly string[]) {
    return this.lock(scope, productIds);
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

export class InMemoryIntakeRepository implements IntakeRepository {
  readonly rows = new Map<string, IntakeState>();

  async create(intake: Intake) {
    this.rows.set(intake.id, intake.snapshot());
  }

  async find(userId: string, id: string) {
    const row = this.rows.get(id);
    return row?.userId === userId ? Intake.restore(row) : null;
  }

  lock(userId: string, id: string) {
    return this.find(userId, id);
  }

  async save(intake: Intake) {
    if ((this.rows.get(intake.id)?.status ?? 'draft') !== 'draft') {
      throw new IntakeNotDraftError(intake.id, 'confirm');
    }
    this.rows.set(intake.id, intake.snapshot());
    return intake;
  }

  async cancelDrafts(userId: string) {
    const drafts = [...this.rows.values()].filter(
      (r) => r.userId === userId && r.status === 'draft',
    );
    for (const r of drafts) this.rows.set(r.id, { ...r, status: 'cancelled' });
    return drafts.length;
  }

  async list(
    userId: string,
    query: { status: DraftStatus; limit: number },
  ): Promise<IntakePage> {
    return {
      intakes: [...this.rows.values()]
        .filter((r) => r.userId === userId && r.status === query.status)
        .slice(0, query.limit)
        .map((r) => ({ ...r, itemCount: r.items.length })),
      nextCursor: null,
    };
  }
}

export class InMemoryCatalog implements ProductCatalog, ProductMatcher {
  private readonly products: (CatalogProduct & {
    owner: InventoryScope;
    aliases: string[];
  })[] = [];

  add(owner: InventoryScope, name: string, unit: StockUnit = 'kg') {
    const product = {
      id: randomUUID(),
      name,
      unit,
      category: 'grocery' as const,
      owner,
      aliases: [],
    };
    this.products.push(product);
    return product;
  }

  private in(scope: InventoryScope) {
    return this.products.filter((p) => visible(p.owner, scope));
  }

  async findMany(scope: InventoryScope, ids: readonly string[]) {
    return this.in(scope).filter((p) => ids.includes(p.id));
  }

  ledger?: InMemoryStockLedger;

  async views(scope: InventoryScope, ids: readonly string[]) {
    return (await this.findMany(scope, ids)).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      quantity: this.ledger?.balanceOf(p.id) ?? 0,
      unit: p.unit,
      minQuantity: 1,
      stockStatus: 'ok' as const,
      avgUnitPrice: null,
      lastPurchasedAt: null,
      lastConsumedAt: null,
      avgWeeklyUsage: null,
      repurchaseDays: null,
      active: true,
    }));
  }

  readonly details = new Map<string, IntakeProductDetails>();

  async prepareIntake(
    scope: InventoryScope,
    items: readonly IntakeProductRequest[],
  ) {
    const mine = this.in(scope);
    if (
      items.some((i) => i.productId && !mine.some((p) => p.id === i.productId))
    ) {
      return items.map(
        (i) => mine.find((p) => p.id === i.productId)?.id ?? null,
      );
    }
    return items.map((i) => {
      if (i.productId) return i.productId;
      const same = this.in(scope).find(
        (p) => p.name.toLowerCase() === i.name.toLowerCase(),
      );
      if (same) return same.id;
      const { id } = this.add(scope, i.name, i.unit);
      this.ledger?.add(scope, 0, i.unit, id);
      return id;
    });
  }

  async applyIntakeDetails(
    _scope: InventoryScope,
    details: readonly (IntakeProductDetails & { productId: string })[],
  ) {
    for (const d of details) this.details.set(d.productId, d);
  }

  async hints(scope: InventoryScope) {
    return this.in(scope).map((p) => p.name);
  }

  async match(scope: InventoryScope, names: readonly string[]) {
    const find = createMatcher(this.in(scope));
    return names.map((name) => find(name));
  }
}

export class RecordingLogger implements InventoryLogger {
  readonly events: ({ event: string } & Record<string, unknown>)[] = [];
  private record(event: string, fields: object) {
    this.events.push({ event, ...fields });
  }
  intakeDrafted(f: object) {
    this.record('intakeDrafted', f);
  }
  parseFallback(f: object) {
    this.record('parseFallback', f);
  }
  receiptFailed(f: object) {
    this.record('receiptFailed', f);
  }
  nfCollected(f: object) {
    this.record('nfCollected', f);
  }
  stockOutDrafted(f: object) {
    this.record('stockOutDrafted', f);
  }
  quickStockOut(f: object) {
    this.record('quickStockOut', f);
  }
  alertsFailed(f: object) {
    this.record('alertsFailed', f);
  }
  stockOutConfirmed(f: object) {
    this.record('stockOutConfirmed', f);
  }
  intakeConfirmed(f: object) {
    this.record('intakeConfirmed', f);
  }
  nfLogFailed(f: object) {
    this.record('nfLogFailed', f);
  }
}

export class TrackingUnitOfWork implements UnitOfWork {
  open = false;

  async run<T>(work: () => Promise<T>): Promise<T> {
    this.open = true;
    try {
      return await work();
    } finally {
      this.open = false;
    }
  }
}

export function intakeFakes() {
  const scope = inventoryScope(randomUUID(), null);
  const clock = new FixedClock();
  const uow = new TrackingUnitOfWork();
  const intakes = new InMemoryIntakeRepository();
  const catalog = new InMemoryCatalog();
  const logger = new RecordingLogger();
  return {
    scope,
    clock,
    uow,
    intakes,
    catalog,
    logger,
    drafter: new IntakeDrafter(uow, intakes, catalog, clock, logger),
    create: new CreateManualIntake(uow, intakes, catalog, clock, logger),
    list: new ListIntakes(intakes),
    get: new GetIntake(intakes),
    update: new UpdateIntake(uow, intakes, catalog, clock),
    cancel: new CancelIntake(uow, intakes, clock),
    clear: new ClearIntakeDrafts(intakes, clock),
  };
}

export class InMemoryNfLog implements NfCollectorLog {
  readonly rows: NfAttempt[] = [];
  broken = false;

  async record(attempt: NfAttempt) {
    if (this.broken) throw new Error('log down');
    this.rows.push(attempt);
  }

  async stats() {
    return [];
  }
}

export function nfFakes() {
  const f = intakeFakes();
  const attempts = new InMemoryNfLog();
  const behavior: { error: Error | null; empty: boolean } = {
    error: null,
    empty: false,
  };
  const seen: boolean[] = [];
  const collector: NfCollector = {
    info: { code: 'SP', label: 'São Paulo', portal: '', notes: '' },
    collect: async () => {
      seen.push(f.uow.open);
      if (behavior.error) throw behavior.error;
      return {
        items: behavior.empty
          ? []
          : [
              {
                name: 'Arroz',
                quantity: 1,
                unit: 'kg',
                unitPrice: 5,
                sortOrder: 0,
              },
            ],
        storeName: 'Mercado',
        consultaUrl: 'https://portal.test/1',
        collector: 'SP',
      };
    },
  };
  const registry: NfCollectorRegistry = {
    forState: (stateCode) => {
      if (stateCode === 'SP') return collector;
      throw new NfCollectionError('nf_uf_unsupported', 'sem suporte', {
        stateCode,
        supported: ['SP'],
      });
    },
    coverage: () => ({
      priorityStates: ['SP'],
      supportedStates: ['SP'],
      states: [],
    }),
  };
  const parseNf = new ParseNfQr(registry, attempts, f.drafter, f.logger);
  return { ...f, attempts, behavior, seen, parseNf };
}

export class InMemoryStockOutRepository implements StockOutRepository {
  readonly rows = new Map<string, StockOutState>();

  async create(stockOut: StockOut) {
    this.rows.set(stockOut.id, stockOut.snapshot());
  }

  async find(userId: string, id: string) {
    const row = this.rows.get(id);
    return row?.userId === userId ? StockOut.restore(row) : null;
  }

  lock(userId: string, id: string) {
    return this.find(userId, id);
  }

  async save(stockOut: StockOut) {
    if ((this.rows.get(stockOut.id)?.status ?? 'draft') !== 'draft') {
      throw new StockOutNotDraftError(stockOut.id, 'confirm');
    }
    this.rows.set(stockOut.id, stockOut.snapshot());
    return stockOut;
  }

  async cancelDrafts(userId: string) {
    const drafts = [...this.rows.values()].filter(
      (r) => r.userId === userId && r.status === 'draft',
    );
    for (const r of drafts) this.rows.set(r.id, { ...r, status: 'cancelled' });
    return drafts.length;
  }

  async list(
    userId: string,
    query: { status: DraftStatus; limit: number },
  ): Promise<StockOutPage> {
    return {
      stockOuts: [...this.rows.values()]
        .filter((r) => r.userId === userId && r.status === query.status)
        .slice(0, query.limit)
        .map((r) => ({ ...r, itemCount: r.items.length })),
      nextCursor: null,
    };
  }
}

export function textParserOf(items: [string, number][]) {
  const intents: ParseIntent[] = [];
  const parser: TextParser & { intents: ParseIntent[] } = {
    intents,
    aiConfigured: true,
    parse: async (_text, action) => {
      intents.push(action);
      return {
        action,
        parser: 'gemini',
        items: items.map(([name, quantity]) => ({
          name,
          quantity,
          unit: 'un',
          category: 'other',
          unitPrice: null,
          confidence: 0.9,
        })),
      };
    },
  };
  return parser;
}

export class FakeStockAlerts implements StockAlerts {
  readonly evaluated: string[] = [];
  broken = false;

  async evaluate(userId: string) {
    if (this.broken) throw new Error('alerts down');
    this.evaluated.push(userId);
  }
}

export function stockOutFakes() {
  const f = inventoryFakes();
  const { uow, ledger, clock, estimates } = f;
  const stockOuts = new InMemoryStockOutRepository();
  const catalog = new InMemoryCatalog();
  const logger = new RecordingLogger();
  const stockOutDrafter = new StockOutDrafter(uow, stockOuts, clock, logger);
  catalog.ledger = ledger;
  const alerts = new FakeStockAlerts();
  const confirmer = new Confirmer(
    uow,
    new InMemoryIdempotencyGuard(),
    alerts,
    logger,
  );
  const intakes = new InMemoryIntakeRepository();
  const purchases = new InMemoryPurchaseRecorder();
  const quick = new QuickStockOut(uow, f.apply, catalog, alerts, logger);
  return {
    ...f,
    stockOuts,
    catalog,
    logger,
    stockOutDrafter,
    alerts,
    confirmer,
    purchases,
    createIn: new CreateManualIntake(uow, intakes, catalog, clock, logger),
    confirmIn: new ConfirmIntake(
      confirmer,
      intakes,
      f.apply,
      catalog,
      purchases,
      clock,
      logger,
    ),
    confirmOut: new ConfirmStockOut(
      confirmer,
      stockOuts,
      ledger,
      f.apply,
      catalog,
      clock,
      logger,
    ),
    consume: new QuickConsume(quick),
    markOut: new QuickMarkOut(quick),
    product: (
      name: string,
      quantity: number,
      unit: StockUnit = 'un',
      owner: InventoryScope = f.scope,
    ) => ledger.add(owner, quantity, unit, catalog.add(owner, name, unit).id),
    usual: (productId: string, quantity: number) =>
      void ledger.saveConsumptionStats(f.scope, [
        { productId, avgWeeklyUsage: quantity, consumptionCycleDays: 7 },
      ]),
    createDraft: new CreateStockOutDraft(
      catalog,
      ledger,
      estimates,
      stockOutDrafter,
    ),
    listOuts: new ListStockOuts(stockOuts),
    getOut: new GetStockOut(stockOuts),
    updateOut: new UpdateStockOut(uow, stockOuts, ledger, clock),
    cancelOut: new CancelStockOut(uow, stockOuts, clock),
    clearOuts: new ClearStockOutDrafts(stockOuts, clock),
  };
}

export class InMemoryIdempotencyGuard implements IdempotencyGuard {
  private readonly stored = new Map<string, { hash: string; body: object }>();

  async once<T extends object>(
    userId: string,
    { key, ...request }: IdempotencyClaim,
    work: () => Promise<T>,
  ) {
    const id = `${userId}:${key}`;
    const hash = JSON.stringify(request);
    const found = this.stored.get(id);
    if (found) {
      if (found.hash !== hash) throw new IdempotencyKeyReusedError();
      return { body: found.body as T, replayed: true };
    }
    const body = await work();
    this.stored.set(id, { hash, body });
    return { body, replayed: false };
  }
}

export class InMemoryPurchaseRecorder implements PurchaseRecorder {
  readonly rows: PurchaseToRecord[] = [];

  async record(purchase: PurchaseToRecord) {
    this.rows.push(purchase);
    return {
      id: randomUUID(),
      totalAmount: purchase.total,
      storeName: purchase.storeName,
      purchasedAt: purchase.purchasedAt,
    };
  }
}
