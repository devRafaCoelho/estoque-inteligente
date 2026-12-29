import { z } from 'zod';
import { Prisma } from '../../../../../generated/prisma/client.js';
import { isUuid } from '../../../../../shared/database/uuid.js';
import {
  decodeCursor,
  toPage,
} from '../../../../../shared/pagination/cursor.js';
import type { RawPayload } from '../../../domain/draft-status.js';
import { InvalidCursorError } from '../../../domain/errors.js';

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

export const POSITION = Prisma.sql`to_char(p.updated_at AT TIME ZONE 'UTC',
  'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS position`;

/** Filtro das linhas seguintes ao cursor. */
export function afterCursor(cursor: string | undefined): Prisma.Sql {
  if (cursor === undefined) return Prisma.empty;
  const at = decodeCursor(cursor, PositionSchema);
  if (!at) throw new InvalidCursorError();
  return Prisma.sql`AND (updated_at, id) < (${at.at}::timestamptz, ${at.id}::uuid)`;
}

export const draftPage = <T extends { position: string; id: string }>(
  rows: T[],
  limit: number,
) => toPage(rows, limit, (row) => ({ at: row.position, id: row.id }));

export const payloadOf = (value: unknown): RawPayload =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as RawPayload)
    : {};
