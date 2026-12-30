import type {
  DashboardAlert,
  DashboardStatsResponse,
  Product,
} from '@estoque/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import {
  scopeSql,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';

const CRITICAL_LIMIT = 4;
const ALERTS_LIMIT = 5;

type Counts = Omit<DashboardStatsResponse['stats'], 'unreadNotifications'>;
type ProductRow = Omit<Product, 'lastPurchasedAt' | 'lastConsumedAt'> & {
  lastPurchasedAt: Date | null;
  lastConsumedAt: Date | null;
};
type AlertRow = Omit<DashboardAlert, 'readAt' | 'createdAt' | 'unread'> & {
  createdAt: Date;
  total: number;
};

const iso = (value: Date | null) => value?.toISOString() ?? null;

/** Resumo da tela inicial, somente leitura (ADR-0029). */
@Injectable()
export class DashboardStatsQuery {
  constructor(
    @Inject(TransactionRunner)
    private readonly db: Pick<TransactionRunner, 'client'>,
  ) {}

  async execute(scope: HouseholdScope): Promise<DashboardStatsResponse> {
    const active = Prisma.sql`active AND deleted_at IS NULL AND ${scopeSql(scope)}`;
    const [counts, critical, alerts] = await Promise.all([
      this.db.client.$queryRaw<Counts[]>`
        SELECT COUNT(*)::int AS total,
               (COUNT(*) FILTER (WHERE quantity > 0 AND quantity > min_quantity))::int AS ok,
               (COUNT(*) FILTER (WHERE quantity > 0 AND quantity <= min_quantity))::int AS low,
               (COUNT(*) FILTER (WHERE quantity <= 0))::int AS out
        FROM products WHERE ${active}`,
      this.db.client.$queryRaw<ProductRow[]>`
        SELECT id::text AS id, name, category::text AS category,
               quantity::float8 AS quantity, unit::text AS unit,
               min_quantity::float8 AS "minQuantity",
               CASE WHEN quantity <= 0 THEN 'out' ELSE 'low' END AS "stockStatus",
               avg_unit_price::float8 AS "avgUnitPrice",
               last_purchased_at AS "lastPurchasedAt",
               last_consumed_at AS "lastConsumedAt",
               avg_weekly_usage::float8 AS "avgWeeklyUsage",
               NULLIF(repurchase_days, 0) AS "repurchaseDays",
               active
        FROM products
        WHERE ${active} AND (quantity <= 0 OR quantity <= min_quantity)
        ORDER BY products.quantity, products.name, products.id
        LIMIT ${CRITICAL_LIMIT}`,
      this.db.client.$queryRaw<AlertRow[]>`
        SELECT id::text AS id, type::text AS type, title, body,
               product_id::text AS "productId", payload,
               created_at AS "createdAt",
               (COUNT(*) OVER ())::int AS total
        FROM notifications
        WHERE user_id = ${scope.userId}::uuid AND read_at IS NULL
        ORDER BY notifications.created_at DESC, notifications.id
        LIMIT ${ALERTS_LIMIT}`,
    ]);

    return {
      stats: {
        ...(counts[0] ?? { total: 0, ok: 0, low: 0, out: 0 }),
        unreadNotifications: alerts[0]?.total ?? 0,
      },
      criticalProducts: critical.map((p) => ({
        ...p,
        lastPurchasedAt: iso(p.lastPurchasedAt),
        lastConsumedAt: iso(p.lastConsumedAt),
      })),
      recentAlerts: alerts.map((a) => ({
        id: a.id,
        type: a.type,
        title: a.title,
        body: a.body,
        productId: a.productId,
        payload: a.payload ?? {},
        readAt: null,
        createdAt: a.createdAt.toISOString(),
        unread: true,
      })),
    };
  }
}
