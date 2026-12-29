import { EventEmitter } from 'node:events';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createMigratedDatabase, query } from '../../test/database.js';
import {
  startSingleProcess,
  type SingleProcess,
} from '../../test/single-process.js';
import { testLogger } from '../../test/test-app.js';
import { keepAliveOnUncaughtErrors } from './legacy-app.js';

const INDEXES = `SELECT indexrelid::text AS oid FROM pg_index
  WHERE indrelid = 'products'::regclass ORDER BY 1`;

describe('legacy bridge', () => {
  let db: string;
  let before: unknown[];
  let s: SingleProcess;

  beforeAll(async () => {
    db = await createMigratedDatabase();
    before = await query(db, INDEXES);
    s = await startSingleProcess(db);
  });
  afterAll(() => s.close());

  it('does not fill catalogs on startup [CA-08]', async () => {
    const [counts] = await query(
      db,
      `SELECT (SELECT count(*)::int FROM product_categories) AS categories,
              (SELECT count(*)::int FROM stock_units) AS units,
              (SELECT count(*)::int FROM brazilian_states) AS states`,
    );

    expect(counts).toEqual({ categories: 0, units: 0, states: 0 });
  });

  it('does not recreate indexes on startup [CA-08]', async () => {
    expect(await query(db, INDEXES)).toEqual(before);
  });

  it('logs uncaught errors instead of crashing', () => {
    const target = new EventEmitter();
    const error = vi.spyOn(testLogger, 'error');
    keepAliveOnUncaughtErrors(testLogger, target);

    target.emit('uncaughtException', new Error('boom'));
    target.emit('unhandledRejection', 'nope');

    expect(error).toHaveBeenCalledTimes(2);
    error.mockRestore();
  });
});
