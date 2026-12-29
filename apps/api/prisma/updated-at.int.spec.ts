import { beforeAll, describe, expect, it } from 'vitest';
import { createMigratedDatabase, query } from '../test/database.js';

const TABLES = [
  'chat_sessions',
  'households',
  'products',
  'shopping_lists',
  'stock_intakes',
  'stock_outs',
  'user_preferences',
  'users',
];

describe('set_updated_at trigger', () => {
  let url: string;

  beforeAll(async () => {
    url = await createMigratedDatabase();
    await query(
      url,
      `WITH u AS (
         INSERT INTO users (first_name, email, updated_at)
         VALUES ('Ana', 'ana@example.com', '2000-01-01') RETURNING id
       ),
       a AS (INSERT INTO user_preferences (user_id, updated_at) SELECT id, '2000-01-01' FROM u),
       b AS (INSERT INTO households (name, owner_user_id, updated_at) SELECT 'Casa', id, '2000-01-01' FROM u),
       c AS (INSERT INTO products (user_id, name, updated_at) SELECT id, 'Arroz', '2000-01-01' FROM u),
       d AS (INSERT INTO stock_intakes (user_id, source, updated_at) SELECT id, 'manual', '2000-01-01' FROM u),
       e AS (INSERT INTO stock_outs (user_id, source, updated_at) SELECT id, 'manual', '2000-01-01' FROM u),
       f AS (INSERT INTO shopping_lists (user_id, updated_at) SELECT id, '2000-01-01' FROM u)
       INSERT INTO chat_sessions (user_id, updated_at) SELECT id, '2000-01-01' FROM u`,
    );
  });

  it.each(TABLES)('advances updated_at on %s [CA-05]', async (table) => {
    const rows = await query<{ updated_at: Date }>(
      url,
      `UPDATE ${table} SET created_at = created_at RETURNING updated_at`,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.updated_at.getUTCFullYear()).toBeGreaterThan(2000);
  });

  it('covers every table that has an updated_at column [CA-05]', async () => {
    const rows = await query(
      url,
      `SELECT c.table_name AS "table",
         EXISTS (
           SELECT 1 FROM pg_trigger t
           WHERE t.tgrelid = format('public.%I', c.table_name)::regclass
             AND t.tgfoid = 'set_updated_at'::regproc
         ) AS covered
       FROM information_schema.columns c
       WHERE c.table_schema = 'public' AND c.column_name = 'updated_at'
       ORDER BY 1`,
    );

    expect(rows).toEqual(TABLES.map((table) => ({ table, covered: true })));
  });
});
