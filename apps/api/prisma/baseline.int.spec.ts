import { PrismaPg } from '@prisma/adapter-pg';
import { describe, expect, it } from 'vitest';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import {
  applyBaseline,
  createDatabase,
  createLegacyDatabase,
  createMigratedDatabase,
  describeSchema,
  migrate,
  prismaCli,
  query,
} from '../test/database.js';

const tableIds = (url: string) =>
  query(
    url,
    `SELECT c.oid::int AS oid, c.relname FROM pg_class c
     JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relname <> '_prisma_migrations'
     ORDER BY 2`,
  );

describe('baseline migration', () => {
  it('creates the same schema as the legacy database.sql [CA-03]', async () => {
    const [migrated, legacy] = await Promise.all([
      createDatabase(),
      createLegacyDatabase(),
    ]);

    await applyBaseline(migrated);

    const schema = await describeSchema(migrated);
    expect(schema.indexes?.length).toBeGreaterThan(0);
    expect(schema).toEqual(await describeSchema(legacy));
  });

  it('adopts an existing database keeping data and tables [CA-04]', async () => {
    const url = await createLegacyDatabase();
    await query(
      url,
      `INSERT INTO users (first_name, email) VALUES ('Ana', 'ana@example.com')`,
    );
    const before = await tableIds(url);

    await prismaCli(url, 'migrate', 'resolve', '--applied', '0_baseline');
    await migrate(url);

    expect(await query(url, 'SELECT email FROM users')).toEqual([
      { email: 'ana@example.com' },
    ]);
    // Migrations posteriores podem criar tabelas; as originais permanecem.
    expect(await tableIds(url)).toEqual(expect.arrayContaining(before));
  });

  it('matches the Prisma schema without drift [CA-03]', async () => {
    const url = await createMigratedDatabase();

    const diff = await prismaCli(
      url,
      'migrate',
      'diff',
      '--from-config-datasource',
      '--to-schema',
      'prisma/schema.prisma',
      '--script',
    );

    expect(diff.trim()).toBe('-- This is an empty migration.');
  });

  it('reads every table through the Prisma client [CA-03]', async () => {
    const url = await createMigratedDatabase();
    await query(
      url,
      `WITH u AS (INSERT INTO users (first_name, email) VALUES ('Ana', 'ana@example.com') RETURNING id)
       INSERT INTO user_preferences (user_id) SELECT id FROM u`,
    );
    const client = new PrismaClient({
      adapter: new PrismaPg({ connectionString: url }),
    });
    const models = Object.values(Prisma.ModelName);

    try {
      for (const model of models) {
        const key = model.charAt(0).toLowerCase() + model.slice(1);
        const delegate = Reflect.get(client, key) as {
          findMany(): Promise<unknown[]>;
        };
        await expect(delegate.findMany()).resolves.toBeInstanceOf(Array);
      }
    } finally {
      await client.$disconnect();
    }

    expect(models).toHaveLength((await tableIds(url)).length);
  });
});
