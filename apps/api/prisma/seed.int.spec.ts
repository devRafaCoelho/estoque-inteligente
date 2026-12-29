import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedCatalogs } from '../src/shared/database/seed-catalogs.js';
import {
  createLegacyDatabase,
  createMigratedDatabase,
  LEGACY_DIR,
  query,
} from '../test/database.js';

const TABLES = ['product_categories', 'stock_units', 'brazilian_states'];

const readCatalogs = (url: string) =>
  Promise.all(
    TABLES.map((table) => query(url, `SELECT * FROM ${table} ORDER BY code`)),
  );

async function runLegacySeed(url: string) {
  const script = `
    const { ensureReferenceData } = require(process.argv[1]);
    const db = require(process.argv[2]);
    ensureReferenceData().then(() => db.pool.end());
  `;
  await promisify(execFile)(
    process.execPath,
    [
      '-e',
      script,
      path.join(LEGACY_DIR, 'src/bootstrap/ensureReferenceData.js'),
      path.join(LEGACY_DIR, 'src/config/db.js'),
    ],
    {
      env: {
        ...process.env,
        NODE_ENV: 'test',
        DATABASE_URL: url,
        JWT_SECRET: 'test-secret',
        LOG_LEVEL: 'error',
      },
    },
  );
}

describe('seedCatalogs', () => {
  let url: string;

  beforeAll(async () => {
    url = await createMigratedDatabase();
    const client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
    });
    try {
      await seedCatalogs(client);
      await seedCatalogs(client);
    } finally {
      await client.$disconnect();
    }
  });

  it('keeps one row per catalog entry when run twice [CA-06]', async () => {
    const catalogs = await readCatalogs(url);

    expect(catalogs.map((rows) => rows.length)).toEqual([9, 10, 27]);
  });

  it('writes the same content as the legacy API [CA-06]', async () => {
    const legacyUrl = await createLegacyDatabase();
    await runLegacySeed(legacyUrl);

    expect(await readCatalogs(url)).toEqual(await readCatalogs(legacyUrl));
  });
});
