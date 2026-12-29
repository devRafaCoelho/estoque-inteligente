import { z } from 'zod';
import { Prisma } from '../../../../../generated/prisma/client.js';
import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import { isUuid } from '../../../../../shared/database/uuid.js';
import {
  decodeCursor,
  toPage,
} from '../../../../../shared/pagination/cursor.js';
import type {
  IntakePage,
  IntakeRepository,
} from '../../../application/ports/intake-repository.js';
import type { DraftStatus, RawPayload } from '../../../domain/draft-status.js';
import { InvalidCursorError } from '../../../domain/errors.js';
import {
  Intake,
  type IntakeSource,
  type IntakeState,
} from '../../../domain/intake.js';
import { Money } from '../../../domain/money.js';
import {
  Quantity,
  type ProductCategory,
  type StockUnit,
} from '../../../domain/quantity.js';

// O cursor guarda os microssegundos do Postgres, que um `Date` perderia.
const isPosition = (at: string) => {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(at)) {
    return false;
  }
  const millis = `${at.slice(0, 23)}Z`;
  const date = new Date(millis);
  return !Number.isNaN(date.getTime()) && date.toISOString() === millis;
};

const PositionSchema = z.object({
  at: z.string().refine(isPosition),
  id: z.string().refine(isUuid),
});

interface StoredItem {
  id: string;
  product_id: string | null;
  name: string;
  quantity: number;
  unit: StockUnit;
  category: ProductCategory | null;
  unit_price: number | null;
  confidence: number | null;
  matched_existing: boolean;
  excluded: boolean;
  sort_order: number;
}

interface IntakeRow {
  id: string;
  user_id: string;
  source: IntakeSource;
  status: DraftStatus;
  raw_input: string | null;
  raw_payload: unknown;
  access_key: string | null;
  state_code: string | null;
  error_message: string | null;
  confirmed_at: Date | null;
  created_at: Date;
  updated_at: Date;
  items: StoredItem[];
}

interface SummaryRow {
  id: string;
  source: IntakeSource;
  status: DraftStatus;
  raw_input: string | null;
  raw_payload: unknown;
  item_count: number;
  created_at: Date;
  updated_at: Date;
  position: string;
}

const payloadOf = (value: unknown): RawPayload =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as RawPayload)
    : {};

const storeOf = (payload: RawPayload) =>
  typeof payload.storeName === 'string' && payload.storeName
    ? payload.storeName
    : null;

/** A loja vive em `raw_payload.storeName`, como no legado. */
function storedPayload({ rawPayload, storeName }: IntakeState): string {
  const keep = storeName !== null || 'storeName' in rawPayload;
  return JSON.stringify(keep ? { ...rawPayload, storeName } : rawPayload);
}

function restore(row: IntakeRow): Intake {
  const rawPayload = payloadOf(row.raw_payload);
  return Intake.restore({
    id: row.id,
    userId: row.user_id,
    source: row.source,
    status: row.status,
    rawInput: row.raw_input || null,
    rawPayload,
    accessKey: row.access_key,
    stateCode: row.state_code || null,
    storeName: storeOf(rawPayload),
    errorMessage: row.error_message || null,
    confirmedAt: row.confirmed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: row.items.map((item) => ({
      id: item.id,
      productId: item.product_id,
      name: item.name,
      quantity: Quantity.of(item.quantity, item.unit),
      category: item.category,
      unitPrice: item.unit_price === null ? null : Money.of(item.unit_price),
      confidence: item.confidence,
      matchedExisting: item.matched_existing,
      excluded: item.excluded,
      sortOrder: item.sort_order,
    })),
  });
}

const SELECT_INTAKE = Prisma.sql`
  SELECT i.id::text, i.user_id::text, i.source::text, i.status::text, i.raw_input,
         i.raw_payload, i.access_key, i.state_code, i.error_message,
         i.confirmed_at, i.created_at, i.updated_at,
         COALESCE((
           SELECT jsonb_agg(to_jsonb(t) ORDER BY t.sort_order, t.created_at, t.id)
           FROM stock_intake_items t WHERE t.intake_id = i.id
         ), '[]'::jsonb) AS items
  FROM stock_intakes i`;

export class PrismaIntakeRepository implements IntakeRepository {
  constructor(private readonly db: TransactionRunner) {}

  async create(intake: Intake): Promise<void> {
    const s = intake.snapshot();
    await this.db.run(async () => {
      await this.db.client.$executeRaw`
        INSERT INTO stock_intakes
          (id, user_id, source, status, raw_input, raw_payload, access_key,
           state_code, created_at, updated_at)
        VALUES (${s.id}::uuid, ${s.userId}::uuid, ${s.source}::intake_source,
          ${s.status}::intake_status, ${s.rawInput}, ${storedPayload(s)}::jsonb,
          ${s.accessKey}, ${s.stateCode}, ${s.createdAt}, ${s.updatedAt})`;
      await this.insertItems(s);
    });
  }

  async find(userId: string, id: string): Promise<Intake | null> {
    if (!isUuid(id)) return null;
    const [row] = await this.db.client.$queryRaw<IntakeRow[]>`
      ${SELECT_INTAKE} WHERE i.id = ${id}::uuid AND i.user_id = ${userId}::uuid`;
    return row ? restore(row) : null;
  }

  async lock(userId: string, id: string): Promise<Intake | null> {
    if (!this.db.inTransaction) {
      throw new Error('Travar uma entrada exige uma transação aberta.');
    }
    if (!isUuid(id)) return null;
    // A leitura vem depois do lock, para enxergar os itens de quem o soltou.
    const locked = await this.db.client.$queryRaw<unknown[]>`
      SELECT 1 FROM stock_intakes
      WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
    return locked.length ? this.find(userId, id) : null;
  }

  save(intake: Intake): Promise<Intake> {
    const s = intake.snapshot();
    return this.db.run(async () => {
      await this.db.client.$executeRaw`
        UPDATE stock_intakes SET status = ${s.status}::intake_status,
          raw_payload = ${storedPayload(s)}::jsonb,
          confirmed_at = ${s.confirmedAt}, updated_at = ${s.updatedAt}
        WHERE id = ${s.id}::uuid AND user_id = ${s.userId}::uuid`;
      if (s.status !== 'cancelled') {
        await this.db.client.$executeRaw`
          DELETE FROM stock_intake_items WHERE intake_id = ${s.id}::uuid`;
        await this.insertItems(s);
      }
      const saved = await this.find(s.userId, s.id);
      if (!saved) throw new Error('Entrada gravada não encontrada.');
      return saved;
    });
  }

  cancelDrafts(userId: string, now: Date): Promise<number> {
    return this.db.client.$executeRaw`
      UPDATE stock_intakes SET status = 'cancelled', updated_at = ${now}
      WHERE user_id = ${userId}::uuid AND status = 'draft'`;
  }

  async list(
    userId: string,
    {
      status,
      limit,
      cursor,
    }: { status: DraftStatus; limit: number; cursor?: string },
  ): Promise<IntakePage> {
    let after = Prisma.empty;
    if (cursor !== undefined) {
      const at = decodeCursor(cursor, PositionSchema);
      if (!at) throw new InvalidCursorError();
      after = Prisma.sql`AND (updated_at, id) < (${at.at}::timestamptz, ${at.id}::uuid)`;
    }
    const rows = await this.db.client.$queryRaw<SummaryRow[]>`
      SELECT p.id::text, p.source::text, p.status::text, p.raw_input, p.raw_payload,
             p.created_at, p.updated_at,
             to_char(p.updated_at AT TIME ZONE 'UTC',
                     'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS position,
             (SELECT COUNT(*)::int FROM stock_intake_items t
              WHERE t.intake_id = p.id) AS item_count
      FROM (
        SELECT * FROM stock_intakes
        WHERE user_id = ${userId}::uuid AND status = ${status}::intake_status
        ${after}
        ORDER BY updated_at DESC, id DESC
        LIMIT ${limit + 1}
      ) p
      ORDER BY p.updated_at DESC, p.id DESC`;
    const page = toPage(rows, limit, (row) => ({
      at: row.position,
      id: row.id,
    }));
    return {
      nextCursor: page.nextCursor,
      intakes: page.items.map((row) => ({
        id: row.id,
        source: row.source,
        status: row.status,
        rawInput: row.raw_input || null,
        storeName: storeOf(payloadOf(row.raw_payload)),
        itemCount: row.item_count,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    };
  }

  private async insertItems({ id, items }: IntakeState): Promise<void> {
    const data = items.map((item) => ({
      id: item.id,
      product_id: item.productId,
      name: item.name,
      quantity: item.quantity.toDecimalString(),
      unit: item.quantity.unit,
      category: item.category,
      unit_price: item.unitPrice?.toDecimalString() ?? null,
      confidence: item.confidence,
      matched_existing: item.matchedExisting,
      excluded: item.excluded,
      sort_order: item.sortOrder,
    }));
    await this.db.client.$executeRaw`
      INSERT INTO stock_intake_items
        (id, intake_id, product_id, name, quantity, unit, category, unit_price,
         confidence, matched_existing, excluded, sort_order)
      SELECT r.id, ${id}::uuid, r.product_id, r.name, r.quantity, r.unit,
             r.category, r.unit_price, r.confidence, r.matched_existing,
             r.excluded, r.sort_order
      FROM jsonb_to_recordset(${JSON.stringify(data)}::jsonb) AS r(
        id uuid, product_id uuid, name text, quantity numeric,
        unit stock_unit, category product_category, unit_price numeric,
        confidence numeric, matched_existing boolean, excluded boolean,
        sort_order int)`;
  }
}
