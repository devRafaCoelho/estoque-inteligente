import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { describe, expect, it, vi } from 'vitest';
import { startContainer } from '../../test/container-process.js';
import {
  API_DIR,
  createDatabase,
  createLegacyDatabase,
  createMigratedDatabase,
  query,
} from '../../test/database.js';
import { testConfig } from '../../test/test-config.js';
import { createLogger } from '../shared/logging/logger.js';
import { migrateDatabase } from './migrate.js';

const logger = createLogger(testConfig(), { write: () => {} });

const states = async (db: string) =>
  (
    await query<{ total: number }>(
      db,
      'SELECT count(*)::int AS total FROM brazilian_states',
    )
  )[0]?.total;

describe('migrateDatabase', () => {
  it('migrates and seeds once, then skips the CLI [CA-12]', async () => {
    const db = await createDatabase();

    const first = await migrateDatabase({ databaseUrl: db, logger });
    const deploy = vi.fn(async () => {});
    const seed = vi.fn(async () => {});
    const second = await migrateDatabase({
      databaseUrl: db,
      logger,
      deploy,
      seed,
    });

    expect(first).toContain('0_baseline');
    expect(await states(db)).toBe(27);
    expect(second).toEqual([]);
    expect(deploy).not.toHaveBeenCalled();
    expect(seed).not.toHaveBeenCalled();
  });

  it('refuses a legacy database without history [CA-12]', async () => {
    const db = await createLegacyDatabase();

    await expect(migrateDatabase({ databaseUrl: db, logger })).rejects.toThrow(
      'migrate resolve',
    );
  });

  it('fails when a migration has an error [CA-12]', async () => {
    const db = await createMigratedDatabase();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'broken-'));
    try {
      fs.cpSync(path.join(API_DIR, 'prisma', 'migrations'), dir, {
        recursive: true,
      });
      fs.mkdirSync(path.join(dir, '99990101000000_broken'));
      fs.writeFileSync(
        path.join(dir, '99990101000000_broken', 'migration.sql'),
        'SELECT * FROM missing_table;',
      );

      await expect(
        migrateDatabase({ databaseUrl: db, logger, migrationsDir: dir }),
      ).rejects.toThrow('prisma migrate deploy');

      const { exited } = await startContainer(db);
      expect(await exited).toBe(1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('prepares the database before opening the port [CA-12]', async () => {
    const db = await createDatabase();
    const { child, exited, url } = await startContainer(db);
    try {
      let ready = false;
      while (!ready && child.exitCode === null) {
        ready = await fetch(`${url}/health`).then(
          (r) => r.ok,
          () => false,
        );
        if (!ready) await sleep(100);
      }

      expect(ready).toBe(true);
      expect(await states(db)).toBe(27);
    } finally {
      child.kill();
      await exited;
    }
  });
});
