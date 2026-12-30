import { Prisma } from '../../../../../generated/prisma/client.js';
import type {
  DatabaseClient,
  TransactionRunner,
} from '../../../../../shared/database/transaction-runner.js';
import { isUuid } from '../../../../../shared/database/uuid.js';
import {
  scopeSql,
  scopeWhere,
} from '../../../../../shared/household-scope/household-scope.js';
import type {
  LedgerContext,
  StatsUpdate,
  StockLedger,
  StoredMovement,
} from '../../../application/ports/stock-ledger.js';
import type {
  ConsumptionSignals,
  OutMovement,
} from '../../../domain/consumption-estimate.js';
import { Quantity, type StockUnit } from '../../../domain/quantity.js';
import type { InventoryScope } from '../../../domain/scope.js';
import {
  StockBalance,
  type StockChange,
} from '../../../domain/stock-balance.js';

const inScope = (scope: InventoryScope) =>
  Prisma.sql`${scopeSql(scope, 'p')} AND p.deleted_at IS NULL`;

const toQuantity = (thousandths: number, unit: StockUnit) =>
  Quantity.fromThousandths(thousandths, unit);

const fromDecimal = (value: Prisma.Decimal, unit: StockUnit) =>
  Quantity.fromThousandths(value.times(1000).toNumber(), unit);

interface NetChange {
  productId: string;
  before: number;
  after: number;
  purchased: boolean;
  consumed: boolean;
}

/** Soma as variações de cada produto, conferindo o encadeamento. */
function netChanges(changes: readonly StockChange[]): NetChange[] {
  const byProduct = new Map<string, NetChange>();
  for (const { balance, before, movement } of changes) {
    const net = byProduct.get(balance.productId) ?? {
      productId: balance.productId,
      before: before.thousandths,
      after: before.thousandths,
      purchased: false,
      consumed: false,
    };
    if (net.after !== before.thousandths) {
      throw new Error('Variações de saldo fora de sequência.');
    }
    net.after = balance.quantity.thousandths;
    net.purchased ||= movement?.type === 'in';
    net.consumed ||= movement?.type === 'out';
    byProduct.set(balance.productId, net);
  }
  return [...byProduct.values()].filter(
    (n) => n.after !== n.before || n.purchased || n.consumed,
  );
}

const decimal = (thousandths: number) =>
  Prisma.sql`(${thousandths}::numeric / 1000)`;

export class PrismaStockLedger implements StockLedger {
  constructor(private readonly db: TransactionRunner) {}

  read(scope: InventoryScope, productIds: readonly string[]) {
    return this.balances(this.db.client, scope, productIds, false);
  }

  async lock(
    scope: InventoryScope,
    productIds: readonly string[],
  ): Promise<Map<string, StockBalance>> {
    return this.balances(this.transaction(), scope, productIds, true);
  }

  private async balances(
    client: DatabaseClient,
    scope: InventoryScope,
    productIds: readonly string[],
    lock: boolean,
  ): Promise<Map<string, StockBalance>> {
    const ids = productIds.filter(isUuid);
    if (!ids.length) return new Map();
    // A ordem fixa por id evita deadlock entre transações.
    const rows = await client.$queryRaw<
      { id: string; thousandths: number; unit: StockUnit }[]
    >`
      SELECT p.id::text AS id, (p.quantity * 1000)::float8 AS thousandths,
        p.unit::text AS unit
      FROM products p
      WHERE p.id = ANY(${ids}::uuid[]) AND ${inScope(scope)}
      ORDER BY p.id
      ${lock ? Prisma.sql`FOR NO KEY UPDATE` : Prisma.empty}`;
    return new Map(
      rows.map((row) => [
        row.id,
        StockBalance.of(row.id, toQuantity(row.thousandths, row.unit)),
      ]),
    );
  }

  async save(
    scope: InventoryScope,
    changes: readonly StockChange[],
    context: LedgerContext,
  ): Promise<void> {
    const client = this.transaction();
    const nets = netChanges(changes);
    if (!nets.length) return;

    await this.attribute(client, scope.userId, context.origin);
    const values = nets.map(
      (n) =>
        Prisma.sql`(${n.productId}::uuid, ${decimal(n.before)},
          ${decimal(n.after - n.before)}, ${n.purchased}::boolean,
          ${n.consumed}::boolean)`,
    );
    const updated = await client.$executeRaw`
      UPDATE products p SET
        quantity = p.quantity + v.delta,
        last_purchased_at = CASE WHEN v.purchased THEN statement_timestamp() ELSE p.last_purchased_at END,
        last_consumed_at = CASE WHEN v.consumed THEN statement_timestamp() ELSE p.last_consumed_at END
      FROM (VALUES ${Prisma.join(values)}) AS v(id, before, delta, purchased, consumed)
      WHERE p.id = v.id AND p.quantity = v.before AND ${inScope(scope)}`;
    if (updated !== nets.length) {
      throw new Error('O saldo mudou antes de ser gravado.');
    }
    await this.attribute(client, '', '');

    const rows = changes
      .flatMap(({ movement }) => (movement ? [movement] : []))
      .map(
        (m, i) =>
          Prisma.sql`(${m.productId}::uuid, ${m.type}::movement_type,
            ${m.quantity.toDecimalString()}::numeric,
            ${m.quantity.unit}::stock_unit,
            ${m.before.toDecimalString()}::numeric,
            ${m.after.toDecimalString()}::numeric, ${i}::int)`,
      );
    if (!rows.length) return;
    // `NOW()` marcaria o início da transação, anterior à espera pelo lock.
    // O instante do comando e o deslocamento preservam a ordem real.
    await client.$executeRaw`
      INSERT INTO stock_movements (user_id, product_id, intake_id, stock_out_id,
        type, quantity, unit, quantity_before, quantity_after, note, created_at)
      SELECT ${scope.userId}::uuid, v.product_id, ${context.intakeId ?? null}::uuid,
        ${context.stockOutId ?? null}::uuid, v.type, v.quantity, v.unit,
        v.before, v.after, ${context.note ?? null}::text,
        statement_timestamp() + v.position * interval '1 microsecond'
      FROM (VALUES ${Prisma.join(rows)})
        AS v(product_id, type, quantity, unit, before, after, position)`;
  }

  async recentMovements(
    scope: InventoryScope,
    productId: string,
    limit: number,
  ): Promise<StoredMovement[]> {
    if (!isUuid(productId)) return [];
    const rows = await this.db.client.stockMovement.findMany({
      where: { productId, product: { ...scopeWhere(scope), deletedAt: null } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    return rows.map((row) => ({
      id: row.id,
      productId: row.productId,
      userId: row.userId,
      type: row.type,
      quantity: fromDecimal(row.quantity, row.unit),
      before: fromDecimal(row.quantityBefore, row.unit),
      after: fromDecimal(row.quantityAfter, row.unit),
      note: row.note || null,
      createdAt: row.createdAt,
    }));
  }

  async recentOuts(
    scope: InventoryScope,
    productIds: readonly string[],
    limit: number,
  ): Promise<Map<string, OutMovement[]>> {
    const result = new Map<string, OutMovement[]>();
    const ids = productIds.filter(isUuid);
    if (!ids.length) return result;
    const rows = await this.db.client.$queryRaw<
      { productId: string; quantity: number; at: Date }[]
    >`
      SELECT p.id::text AS "productId", m.quantity, m.at
      FROM products p
      CROSS JOIN LATERAL (
        SELECT s.quantity::float8 AS quantity, s.created_at AS at
        FROM stock_movements s
        WHERE s.product_id = p.id AND s.type = 'out'
        ORDER BY s.created_at DESC
        LIMIT ${limit}
      ) m
      WHERE p.id = ANY(${ids}::uuid[]) AND ${inScope(scope)}
      ORDER BY p.id, m.at`;
    for (const { productId, quantity, at } of rows) {
      const list = result.get(productId) ?? [];
      list.push({ quantity, at });
      result.set(productId, list);
    }
    return result;
  }

  async lastOutAt(scope: InventoryScope): Promise<Date | null> {
    // Inclui produtos excluídos: a baixa aconteceu mesmo assim.
    const [row] = await this.db.client.$queryRaw<{ at: Date | null }[]>`
      SELECT MAX(m.at) AS at
      FROM products p
      CROSS JOIN LATERAL (
        SELECT s.created_at AS at FROM stock_movements s
        WHERE s.product_id = p.id AND s.type = 'out'
        ORDER BY s.created_at DESC LIMIT 1
      ) m
      WHERE ${scopeSql(scope, 'p')}`;
    return row?.at ?? null;
  }

  async consumptionSignals(
    scope: InventoryScope,
    productIds?: readonly string[],
  ): Promise<ConsumptionSignals[]> {
    const ids = productIds?.filter(isUuid);
    if (ids && !ids.length) return [];
    const filter = ids
      ? Prisma.sql`p.id = ANY(${ids}::uuid[])`
      : Prisma.sql`p.active`;
    const rows = await this.db.client.$queryRaw<
      (Omit<ConsumptionSignals, 'quantity'> & {
        thousandths: number;
        unit: StockUnit;
      })[]
    >`
      SELECT p.id::text AS "productId", (p.quantity * 1000)::float8 AS thousandths,
        p.unit::text AS unit, p.last_consumed_at AS "lastConsumedAt",
        p.avg_weekly_usage::float8 AS "avgWeeklyUsage",
        p.consumption_cycle_days AS "consumptionCycleDays",
        p.repurchase_days AS "repurchaseDays"
      FROM products p
      WHERE ${filter} AND ${inScope(scope)}
      ORDER BY p.name, p.id`;
    return rows.map(({ thousandths, unit, ...signals }) => ({
      ...signals,
      quantity: toQuantity(thousandths, unit),
    }));
  }

  async saveConsumptionStats(
    scope: InventoryScope,
    stats: readonly StatsUpdate[],
  ): Promise<void> {
    if (!stats.length) return;
    const values = stats.map(
      (s) =>
        Prisma.sql`(${s.productId}::uuid, ${s.avgWeeklyUsage}::numeric,
          ${s.consumptionCycleDays}::int)`,
    );
    await this.db.client.$executeRaw`
      UPDATE products p SET avg_weekly_usage = v.weekly,
        consumption_cycle_days = v.cycle
      FROM (VALUES ${Prisma.join(values)}) AS v(id, weekly, cycle)
      WHERE p.id = v.id AND ${inScope(scope)}`;
  }

  private async attribute(
    client: DatabaseClient,
    actorId: string,
    origin: string,
  ): Promise<void> {
    await client.$executeRaw`
      SELECT set_config('estoque.actor_id', ${actorId}, true),
        set_config('estoque.audit_origin', ${origin}, true)`;
  }

  private transaction(): DatabaseClient {
    if (!this.db.inTransaction) {
      throw new Error('O razão de estoque exige uma transação aberta.');
    }
    return this.db.client;
  }
}
