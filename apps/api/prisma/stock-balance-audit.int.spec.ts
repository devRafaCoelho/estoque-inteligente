import { beforeAll, describe, expect, it } from 'vitest';
import { createMigratedDatabase, query } from '../test/database.js';

describe('stock balance audit triggers', () => {
  let url: string;
  let userId: string;

  const add = async (quantity: number) => {
    const [row] = await query<{ id: string }>(
      url,
      `INSERT INTO products (user_id, name, quantity) VALUES ($1, 'Arroz', $2) RETURNING id`,
      [userId, quantity],
    );
    if (!row) throw new Error('missing product');
    return row.id;
  };
  const audits = (id: string) =>
    query(
      url,
      `SELECT quantity_before::float8 AS before, quantity_after::float8 AS after,
         actor_id AS actor, origin
       FROM stock_balance_audits WHERE product_id = $1 ORDER BY changed_at`,
      [id],
    );
  const unattributed = (before: number, after: number) => ({
    before,
    after,
    actor: null,
    origin: 'unattributed',
  });

  beforeAll(async () => {
    url = await createMigratedDatabase();
    const [user] = await query<{ id: string }>(
      url,
      `INSERT INTO users (first_name, email) VALUES ('Ana', 'ana@example.com') RETURNING id`,
    );
    userId = user?.id ?? '';
  });

  it('records a direct change as unattributed [CA-12]', async () => {
    const id = await add(0);

    await query(url, 'UPDATE products SET quantity = 4 WHERE id = $1', [id]);

    expect(await audits(id)).toEqual([unattributed(0, 4)]);
  });

  it('records an initial balance on insert [CA-12]', async () => {
    expect(await audits(await add(3))).toEqual([unattributed(0, 3)]);
  });

  it('ignores updates that keep the balance [CA-12]', async () => {
    const id = await add(0);

    await query(url, `UPDATE products SET name = 'Feijão' WHERE id = $1`, [id]);
    await query(url, 'UPDATE products SET quantity = 0 WHERE id = $1', [id]);

    expect(await audits(id)).toEqual([]);
  });

  it('reads the actor only within its transaction [CA-12]', async () => {
    const id = await add(0);

    await query(
      url,
      `BEGIN;
       SELECT set_config('estoque.actor_id', '${userId}', true),
         set_config('estoque.audit_origin', 'intake', true);
       UPDATE products SET quantity = 2 WHERE id = '${id}';
       COMMIT;
       UPDATE products SET quantity = 1 WHERE id = '${id}';`,
    );

    expect(await audits(id)).toEqual([
      { before: 0, after: 2, actor: userId, origin: 'intake' },
      unattributed(2, 1),
    ]);
  });

  it('refuses to update or delete audit records [CA-13]', async () => {
    const id = await add(5);

    await expect(
      query(
        url,
        `UPDATE stock_balance_audits SET origin = 'x' WHERE product_id = $1`,
        [id],
      ),
    ).rejects.toThrow(/imutável/);
    await expect(
      query(url, 'DELETE FROM stock_balance_audits WHERE product_id = $1', [
        id,
      ]),
    ).rejects.toThrow(/imutável/);
    expect(await audits(id)).toHaveLength(1);
  });

  it('allows the cascade of a physically deleted product', async () => {
    const id = await add(5);

    await query(url, 'DELETE FROM products WHERE id = $1', [id]);

    expect(await audits(id)).toEqual([]);
  });
});
