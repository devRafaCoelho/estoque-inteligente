import type { ZodType } from 'zod';

export const DEFAULT_PAGE_SIZE = 20;

/** Cursor opaco: o cliente só o devolve, sem depender do conteúdo. */
export const encodeCursor = (position: object): string =>
  Buffer.from(JSON.stringify(position)).toString('base64url');

/** Devolve `null` para qualquer cursor que não tenha o formato esperado. */
export function decodeCursor<T>(cursor: string, schema: ZodType<T>): T | null {
  if (!/^[A-Za-z0-9_-]+$/.test(cursor)) return null;
  try {
    const value: unknown = JSON.parse(
      Buffer.from(cursor, 'base64url').toString('utf8'),
    );
    const parsed = schema.safeParse(value);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Recebe até `limit + 1` linhas e separa a página da próxima posição. */
export function toPage<T>(
  rows: T[],
  limit: number,
  positionOf: (row: T) => object,
): { items: T[]; nextCursor: string | null } {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  return {
    items,
    nextCursor:
      rows.length > limit && last ? encodeCursor(positionOf(last)) : null,
  };
}
