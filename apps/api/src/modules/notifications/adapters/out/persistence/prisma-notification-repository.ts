import { z } from 'zod';
import { Prisma } from '../../../../../generated/prisma/client.js';
import type { TransactionRunner } from '../../../../../shared/database/transaction-runner.js';
import { isUuid } from '../../../../../shared/database/uuid.js';
import {
  decodeCursor,
  toPage,
} from '../../../../../shared/pagination/cursor.js';
import type {
  NotificationPage,
  NotificationQuery,
  NotificationRepository,
} from '../../../application/ports/notification-repository.js';
import type { RecentAlert } from '../../../domain/alerts.js';
import { InvalidNotificationCursorError } from '../../../domain/errors.js';
import type {
  Notification,
  NotificationPayload,
  NotificationType,
} from '../../../domain/notification.js';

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

const COLUMNS = Prisma.sql`id::text AS id, user_id::text AS "userId",
  type::text AS type, title, body, product_id::text AS "productId", payload,
  read_at AS "readAt", created_at AS "createdAt"`;

type Row = Omit<Notification, 'payload'> & { payload: unknown };

const payloadOf = (value: unknown): NotificationPayload =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as NotificationPayload)
    : {};

const toNotification = (row: Row): Notification => ({
  id: row.id,
  userId: row.userId,
  type: row.type,
  title: row.title,
  body: row.body,
  productId: row.productId,
  payload: payloadOf(row.payload),
  readAt: row.readAt,
  createdAt: row.createdAt,
});

export class PrismaNotificationRepository implements NotificationRepository {
  constructor(private readonly db: TransactionRunner) {}

  async lock(userId: string): Promise<void> {
    if (!this.db.inTransaction) {
      throw new Error('O lock de alertas exige uma transação.');
    }
    const key = `notifications:${userId.toLowerCase()}`;
    await this.db.client
      .$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  recent(userId: string, since: Date): Promise<RecentAlert[]> {
    return this.db.client.notification.findMany({
      where: { userId, createdAt: { gte: since } },
      select: { type: true, productId: true, createdAt: true },
    });
  }

  async addMany(notifications: readonly Notification[]): Promise<void> {
    if (!notifications.length) return;
    await this.db.client.$executeRaw`
      INSERT INTO notifications (id, user_id, type, title, body, product_id, payload, created_at)
      SELECT r.id, r."userId", r.type, r.title, r.body, r."productId", r.payload, r."createdAt"
      FROM jsonb_to_recordset(${JSON.stringify(notifications)}::jsonb) AS r(
        id uuid, "userId" uuid, type notification_type, title text, body text,
        "productId" uuid, payload jsonb, "createdAt" timestamptz)`;
  }

  async list(
    userId: string,
    { unreadOnly, limit, cursor }: NotificationQuery,
  ): Promise<NotificationPage> {
    let after = Prisma.empty;
    if (cursor !== undefined) {
      const at = decodeCursor(cursor, PositionSchema);
      if (!at) throw new InvalidNotificationCursorError();
      after = Prisma.sql`AND (created_at, id) < (${at.at}::timestamptz, ${at.id}::uuid)`;
    }
    const rows = await this.db.client.$queryRaw<
      (Row & { position: string; type: NotificationType })[]
    >`
      SELECT ${COLUMNS}, to_char(created_at AT TIME ZONE 'UTC',
        'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS position
      FROM notifications
      WHERE user_id = ${userId}::uuid
        ${unreadOnly ? Prisma.sql`AND read_at IS NULL` : Prisma.empty} ${after}
      ORDER BY created_at DESC, notifications.id DESC
      LIMIT ${limit + 1}`;
    const page = toPage(rows, limit, (row) => ({
      at: row.position,
      id: row.id,
    }));
    return {
      notifications: page.items.map(toNotification),
      nextCursor: page.nextCursor,
    };
  }

  countUnread(userId: string): Promise<number> {
    return this.db.client.notification.count({
      where: { userId, readAt: null },
    });
  }

  async markRead(
    userId: string,
    id: string,
    now: Date,
  ): Promise<Notification | null> {
    if (!isUuid(id)) return null;
    const [row] = await this.db.client.$queryRaw<Row[]>`
      UPDATE notifications SET read_at = COALESCE(read_at, ${now}::timestamptz)
      WHERE id = ${id}::uuid AND user_id = ${userId}::uuid
      RETURNING ${COLUMNS}`;
    return row ? toNotification(row) : null;
  }

  async markAllRead(userId: string, now: Date): Promise<number> {
    const { count } = await this.db.client.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: now },
    });
    return count;
  }

  async deleteAll(userId: string): Promise<void> {
    await this.db.client.notification.deleteMany({ where: { userId } });
  }
}
