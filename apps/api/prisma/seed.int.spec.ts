import { PrismaPg } from '@prisma/adapter-pg';
import { beforeAll, describe, expect, it } from 'vitest';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { seedCatalogs } from '../src/shared/database/seed-catalogs.js';
import { createMigratedDatabase, query } from '../test/database.js';
import { legacyFixture } from '../test/legacy-fixtures.js';

const TABLES = ['product_categories', 'stock_units', 'brazilian_states'];

const readCatalogs = (url: string) =>
  Promise.all(
    TABLES.map((table) => query(url, `SELECT * FROM ${table} ORDER BY code`)),
  );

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
    expect(await readCatalogs(url)).toEqual(legacyFixture('seed'));
  });
});
