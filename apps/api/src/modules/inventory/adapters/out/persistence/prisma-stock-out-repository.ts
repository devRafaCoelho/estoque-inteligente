import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import { isUuid } from '../../../../../shared/database/uuid.js';
import type {
  StockOutPage,
  StockOutRepository,
} from '../../../application/ports/stock-out-repository.js';
import type { DraftStatus } from '../../../domain/draft-status.js';
import { Quantity, type StockUnit } from '../../../domain/quantity.js';
import {
  StockOut,
  type StockOutSource,
  type StockOutState,
  type StockOutWarning,
} from '../../../domain/stock-out.js';
import { StockOutNotDraftError } from '../../../domain/errors.js';
import {
  afterCursor,
  draftPage,
  payloadOf,
  POSITION,
} from './draft-storage.js';

const WARNINGS: readonly StockOutWarning[] = [
  'product_not_found',
  'exceeds_stock',
];

interface StoredItem {
  id: string;
  product_id: string | null;
  name: string;
  quantity: number;
  unit: StockUnit;
  confidence: number | null;
  matched_existing: boolean;
  available_qty: number | null;
  warning: string | null;
  excluded: boolean;
  sort_order: number;
}

interface SummaryRow {
  id: string;
  source: StockOutSource;
  status: DraftStatus;
  raw_input: string | null;
  item_count: number;
  created_at: Date;
  updated_at: Date;
  position: string;
}

interface StockOutRow {
  id: string;
  user_id: string;
  source: StockOutSource;
  status: DraftStatus;
  raw_input: string | null;
  raw_payload: unknown;
  error_message: string | null;
  confirmed_at: Date | null;
  created_at: Date;
  updated_at: Date;
  items: StoredItem[];
}

const restore = (row: StockOutRow): StockOut =>
  StockOut.restore({
    id: row.id,
    userId: row.user_id,
    source: row.source,
    status: row.status,
    rawInput: row.raw_input || null,
    rawPayload: payloadOf(row.raw_payload),
    errorMessage: row.error_message || null,
    confirmedAt: row.confirmed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: row.items.map((item) => ({
      id: item.id,
      productId: item.product_id,
      name: item.name,
      quantity: Quantity.of(item.quantity, item.unit),
      availableQty:
        item.available_qty === null
          ? null
          : Quantity.of(item.available_qty, item.unit),
      warning: WARNINGS.find((w) => w === item.warning) ?? null,
      confidence: item.confidence,
      matchedExisting: item.matched_existing,
      excluded: item.excluded,
      sortOrder: item.sort_order,
    })),
  });

export class PrismaStockOutRepository implements StockOutRepository {
  constructor(private readonly db: TransactionRunner) {}

  async create(stockOut: StockOut): Promise<void> {
    const s = stockOut.snapshot();
    await this.db.run(async () => {
      await this.db.client.$executeRaw`
        INSERT INTO stock_outs
          (id, user_id, source, status, raw_input, raw_payload, created_at, updated_at)
        VALUES (${s.id}::uuid, ${s.userId}::uuid, ${s.source}::stock_out_source,
          ${s.status}::intake_status, ${s.rawInput},
          ${JSON.stringify(s.rawPayload)}::jsonb, ${s.createdAt}, ${s.updatedAt})`;
      await this.insertItems(s);
    });
  }

  async find(userId: string, id: string): Promise<StockOut | null> {
    if (!isUuid(id)) return null;
    const [row] = await this.db.client.$queryRaw<StockOutRow[]>`
      SELECT o.id::text, o.user_id::text, o.source::text, o.status::text,
             o.raw_input, o.raw_payload, o.error_message, o.confirmed_at,
             o.created_at, o.updated_at,
             COALESCE((
               SELECT jsonb_agg(to_jsonb(t) ORDER BY t.sort_order, t.created_at, t.id)
               FROM stock_out_items t WHERE t.stock_out_id = o.id
             ), '[]'::jsonb) AS items
      FROM stock_outs o
      WHERE o.id = ${id}::uuid AND o.user_id = ${userId}::uuid`;
    return row ? restore(row) : null;
  }

  async lock(userId: string, id: string): Promise<StockOut | null> {
    if (!this.db.inTransaction) {
      throw new Error('Travar uma baixa exige uma transação aberta.');
    }
    if (!isUuid(id)) return null;
    // A leitura vem depois do lock, para enxergar os itens de quem o soltou.
    const locked = await this.db.client.$queryRaw<unknown[]>`
      SELECT 1 FROM stock_outs
      WHERE id = ${id}::uuid AND user_id = ${userId}::uuid FOR UPDATE`;
    return locked.length ? this.find(userId, id) : null;
  }

  save(stockOut: StockOut): Promise<StockOut> {
    const s = stockOut.snapshot();
    return this.db.run(async () => {
      // Só rascunhos mudam: a transição acontece uma única vez.
      const updated = await this.db.client.$executeRaw`
        UPDATE stock_outs SET status = ${s.status}::intake_status,
          confirmed_at = ${s.confirmedAt}, updated_at = ${s.updatedAt}
        WHERE id = ${s.id}::uuid AND user_id = ${s.userId}::uuid
          AND status = 'draft'`;
      if (!updated) {
        throw new StockOutNotDraftError(
          s.id,
          s.status === 'confirmed'
            ? 'confirm'
            : s.status === 'cancelled'
              ? 'cancel'
              : 'edit',
        );
      }
      if (s.status !== 'cancelled') {
        await this.db.client.$executeRaw`
          DELETE FROM stock_out_items WHERE stock_out_id = ${s.id}::uuid`;
        await this.insertItems(s);
      }
      const saved = await this.find(s.userId, s.id);
      if (!saved) throw new Error('Baixa gravada não encontrada.');
      return saved;
    });
  }

  cancelDrafts(userId: string, now: Date): Promise<number> {
    return this.db.client.$executeRaw`
      UPDATE stock_outs SET status = 'cancelled', updated_at = ${now}
      WHERE user_id = ${userId}::uuid AND status = 'draft'`;
  }

  async list(
    userId: string,
    {
      status,
      limit,
      cursor,
    }: { status: DraftStatus; limit: number; cursor?: string },
  ): Promise<StockOutPage> {
    const after = afterCursor(cursor);
    const rows = await this.db.client.$queryRaw<SummaryRow[]>`
      SELECT p.id::text, p.source::text, p.status::text, p.raw_input,
             p.created_at, p.updated_at, ${POSITION},
             (SELECT COUNT(*)::int FROM stock_out_items t
              WHERE t.stock_out_id = p.id) AS item_count
      FROM (
        SELECT * FROM stock_outs
        WHERE user_id = ${userId}::uuid AND status = ${status}::intake_status
        ${after}
        ORDER BY updated_at DESC, id DESC
        LIMIT ${limit + 1}
      ) p
      ORDER BY p.updated_at DESC, p.id DESC`;
    const page = draftPage(rows, limit);
    return {
      nextCursor: page.nextCursor,
      stockOuts: page.items.map((row) => ({
        id: row.id,
        source: row.source,
        status: row.status,
        rawInput: row.raw_input || null,
        itemCount: row.item_count,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
    };
  }

  private async insertItems({ id, items }: StockOutState): Promise<void> {
    const data = items.map((item) => ({
      id: item.id,
      product_id: item.productId,
      name: item.name,
      quantity: item.quantity.toDecimalString(),
      unit: item.quantity.unit,
      confidence: item.confidence,
      matched_existing: item.matchedExisting,
      available_qty: item.availableQty?.toDecimalString() ?? null,
      warning: item.warning,
      excluded: item.excluded,
      sort_order: item.sortOrder,
    }));
    await this.db.client.$executeRaw`
      INSERT INTO stock_out_items
        (id, stock_out_id, product_id, name, quantity, unit, confidence,
         matched_existing, available_qty, warning, excluded, sort_order)
      SELECT r.id, ${id}::uuid, r.product_id, r.name, r.quantity, r.unit,
             r.confidence, r.matched_existing, r.available_qty, r.warning,
             r.excluded, r.sort_order
      FROM jsonb_to_recordset(${JSON.stringify(data)}::jsonb) AS r(
        id uuid, product_id uuid, name text, quantity numeric,
        unit stock_unit, confidence numeric, matched_existing boolean,
        available_qty numeric, warning text, excluded boolean, sort_order int)`;
  }
}
