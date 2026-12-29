import type {
  ProductCategory,
  StockStatus,
  StockUnit,
} from '@estoque/contracts';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { TransactionRunner } from '../../shared/database/transaction-runner.js';
import { isUuid } from '../../shared/database/uuid.js';
import {
  householdScope,
  scopeSql,
  scopeWhere,
  type HouseholdScope,
} from '../../shared/household-scope/household-scope.js';
import { fromStored, type ProductRow } from './catalog.mapper.js';

export interface ProductPosition {
  name: string;
  id: string;
}

export interface ProductFilters {
  category?: ProductCategory;
  status?: StockStatus;
  search?: string;
  active?: boolean;
  after?: ProductPosition;
  take?: number;
}

export interface NewProduct {
  name: string;
  category: ProductCategory;
  unit: StockUnit;
  minQuantity: number;
  avgUnitPrice?: number | null;
  repurchaseDays?: number | null;
  notes?: string | null;
}

export type ProductChanges = Partial<NewProduct & { active: boolean }>;

export type SimilarProductRow = ProductRow & { score: number };

const COLUMNS = Prisma.sql`
  p.id, p.name, p.category::text AS category, p.quantity::float8 AS quantity,
  p.unit::text AS unit, p.min_quantity::float8 AS "minQuantity",
  p.avg_unit_price::float8 AS "avgUnitPrice",
  p.last_purchased_at AS "lastPurchasedAt",
  p.last_consumed_at AS "lastConsumedAt",
  p.avg_weekly_usage::float8 AS "avgWeeklyUsage",
  p.consumption_cycle_days AS "consumptionCycleDays",
  p.repurchase_days AS "repurchaseDays", p.notes, p.active,
  p.created_at AS "createdAt", p.updated_at AS "updatedAt"`;

const STATUS_SQL: Record<StockStatus, Prisma.Sql> = {
  out: Prisma.sql`p.quantity = 0`,
  low: Prisma.sql`p.quantity > 0 AND p.quantity <= p.min_quantity`,
  ok: Prisma.sql`p.quantity > p.min_quantity`,
};

const inScope = (scope: HouseholdScope) =>
  Prisma.sql`${scopeSql(scope, 'p')} AND p.deleted_at IS NULL`;

const where = (scope: HouseholdScope) => ({
  ...scopeWhere(scope),
  deletedAt: null,
});

/** `%`, `_` e `\` digitados valem como texto. */
const containsPattern = (text: string) =>
  `%${text.replace(/[\\%_]/g, '\\$&')}%`;

function matches(column: Prisma.Sql, text: string): Prisma.Sql {
  const contains = Prisma.sql`${column} ILIKE ${containsPattern(text)}`;
  // Abaixo de três caracteres não há trigramas suficientes.
  return [...text].length >= 3
    ? Prisma.sql`(${contains} OR ${text} <% ${column})`
    : contains;
}

const NAME = Prisma.sql`p.name`;
const ALIAS = Prisma.sql`a.alias`;

@Injectable()
export class ProductRepository {
  constructor(private readonly db: TransactionRunner) {}

  /** Uma única consulta, qualquer que seja o número de produtos. */
  list(
    scope: HouseholdScope,
    filters: ProductFilters = {},
  ): Promise<ProductRow[]> {
    const conditions = [
      inScope(scope),
      Prisma.sql`p.active = ${filters.active ?? true}`,
    ];
    if (filters.category) {
      conditions.push(
        Prisma.sql`p.category = ${filters.category}::product_category`,
      );
    }
    if (filters.status) conditions.push(STATUS_SQL[filters.status]);
    if (filters.search) {
      conditions.push(Prisma.sql`(${matches(NAME, filters.search)} OR EXISTS (
        SELECT 1 FROM product_aliases a
        WHERE a.product_id = p.id AND ${matches(ALIAS, filters.search)}))`);
    }
    if (filters.after) {
      conditions.push(
        Prisma.sql`(p.name, p.id) > (${filters.after.name}, ${filters.after.id}::uuid)`,
      );
    }
    const limit =
      filters.take === undefined
        ? Prisma.empty
        : Prisma.sql`LIMIT ${filters.take}`;
    return this.db.client.$queryRaw<ProductRow[]>`
      SELECT ${COLUMNS} FROM products p
      WHERE ${Prisma.join(conditions, ' AND ')}
      ORDER BY p.name ASC, p.id ASC ${limit}`;
  }

  /** Candidatos ativos, do mais parecido para o menos parecido. */
  findSimilar(
    scope: HouseholdScope,
    text: string,
    limit: number,
  ): Promise<SimilarProductRow[]> {
    const score = (column: Prisma.Sql) =>
      Prisma.sql`CASE WHEN LOWER(${column}) = LOWER(${text}) THEN 1
        ELSE word_similarity(${text}, ${column}) END`;
    return this.db.client.$queryRaw<SimilarProductRow[]>`
      SELECT ${COLUMNS}, GREATEST(
        ${score(NAME)},
        COALESCE((SELECT MAX(${score(ALIAS)}) FROM product_aliases a
                  WHERE a.product_id = p.id), 0)
      )::float8 AS score
      FROM products p
      WHERE ${inScope(scope)} AND p.active AND (${matches(NAME, text)} OR EXISTS (
        SELECT 1 FROM product_aliases a
        WHERE a.product_id = p.id AND ${matches(ALIAS, text)}))
      ORDER BY score DESC, p.name ASC, p.id ASC
      LIMIT ${limit}`;
  }

  async findById(
    scope: HouseholdScope,
    id: string,
  ): Promise<ProductRow | null> {
    if (!isUuid(id)) return null;
    const row = await this.db.client.product.findFirst({
      where: { id, ...where(scope) },
    });
    return row && fromStored(row);
  }

  async findManyByIds(
    scope: HouseholdScope,
    ids: string[],
  ): Promise<ProductRow[]> {
    const rows = await this.db.client.product.findMany({
      where: { id: { in: ids.filter(isUuid) }, ...where(scope) },
    });
    return rows.map(fromStored);
  }

  /** Ids dos produtos com este nome, sem diferenciar maiúsculas. */
  async idsNamed(scope: HouseholdScope, name: string): Promise<string[]> {
    const rows = await this.db.client.$queryRaw<{ id: string }[]>`
      SELECT p.id FROM products p
      WHERE ${inScope(scope)} AND LOWER(p.name) = LOWER(${name})`;
    return rows.map((row) => row.id);
  }

  /** O saldo nasce zerado: quem o grava é o colaborador de estoque. */
  async create(scope: HouseholdScope, data: NewProduct): Promise<ProductRow> {
    return fromStored(
      await this.db.client.product.create({
        data: {
          ...data,
          userId: scope.userId,
          householdId: scope.householdId,
        },
      }),
    );
  }

  async update(
    scope: HouseholdScope,
    id: string,
    changes: ProductChanges,
  ): Promise<ProductRow | null> {
    const [row] = await this.db.client.product.updateManyAndReturn({
      where: { id, ...where(scope) },
      data: { ...changes, updatedAt: new Date() },
    });
    return row ? fromStored(row) : null;
  }

  async softDelete(scope: HouseholdScope, id: string): Promise<boolean> {
    const now = new Date();
    const { count } = await this.db.client.product.updateMany({
      where: { id, ...where(scope) },
      data: { active: false, deletedAt: now, updatedAt: now },
    });
    return count === 1;
  }

  /** Serializa a checagem de nomes e apelidos no mesmo escopo. */
  async lockNames(scope: HouseholdScope): Promise<void> {
    const key = scope.householdId
      ? `catalog:household:${scope.householdId}`
      : `catalog:user:${scope.userId}`;
    await this.db.client
      .$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  async attachSoloTo(userId: string, householdId: string): Promise<void> {
    await this.db.client.product.updateMany({
      where: where(householdScope(userId, null)),
      data: { householdId, updatedAt: new Date() },
    });
  }
}
