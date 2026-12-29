import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import pg from 'pg';

export const API_DIR = fileURLToPath(new URL('..', import.meta.url));
export const LEGACY_DIR = path.resolve(API_DIR, '../../legacy/api');
const MIGRATIONS_DIR = path.join(API_DIR, 'prisma', 'migrations');
const PRISMA_CLI = path.join(
  API_DIR,
  'node_modules',
  'prisma',
  'build',
  'index.js',
);

function adminUrl(): string {
  const value = process.env.TEST_DATABASE_URL;
  if (!value) {
    throw new Error('Rode os testes de integração com `pnpm test:e2e`.');
  }
  const url = new URL(value);
  const overridesHost = ['host', 'hostaddr'].some((p) =>
    url.searchParams.has(p),
  );
  if (!['localhost', '127.0.0.1'].includes(url.hostname) || overridesHost) {
    throw new Error('Os testes de integração só aceitam bancos locais.');
  }
  return value;
}

export async function query<T extends pg.QueryResultRow = pg.QueryResultRow>(
  connectionString: string,
  sql: string,
  params?: unknown[],
): Promise<T[]> {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return (await client.query<T>(sql, params)).rows;
  } finally {
    await client.end();
  }
}

/** Cria um banco vazio. `tools/run-e2e.mjs` remove todos ao final. */
export async function createDatabase(): Promise<string> {
  const base = adminUrl();
  const prefix = process.env.TEST_DATABASE_PREFIX ?? 'it_manual_';
  const name = `${prefix}${randomBytes(4).toString('hex')}`;
  await query(base, `CREATE DATABASE ${name}`);
  const url = new URL(base);
  url.pathname = `/${name}`;
  return url.href;
}

export async function prismaCli(
  connectionString: string,
  ...args: string[]
): Promise<string> {
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [PRISMA_CLI, ...args],
    {
      cwd: API_DIR,
      env: { ...process.env, DATABASE_URL: connectionString },
    },
  );
  return stdout;
}

export async function migrate(connectionString: string): Promise<void> {
  await prismaCli(connectionString, 'migrate', 'deploy');
}

/** Aplica somente a baseline, sem as migrations posteriores. */
export async function applyBaseline(connectionString: string): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'baseline-'));
  try {
    const migrations = path.join(dir, 'migrations');
    fs.mkdirSync(migrations);
    for (const entry of ['0_baseline', 'migration_lock.toml']) {
      fs.cpSync(
        path.join(MIGRATIONS_DIR, entry),
        path.join(migrations, entry),
        {
          recursive: true,
        },
      );
    }
    const config = path.join(dir, 'prisma.config.mjs');
    fs.writeFileSync(
      config,
      `export default ${JSON.stringify({
        schema: path.join(API_DIR, 'prisma', 'schema.prisma'),
        migrations: { path: migrations },
        datasource: { url: connectionString },
      })};`,
    );
    await prismaCli(connectionString, 'migrate', 'deploy', '--config', config);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

export async function createMigratedDatabase(): Promise<string> {
  const url = await createDatabase();
  await migrate(url);
  return url;
}

/** Cria um banco do jeito antigo, direto do `database.sql`. */
export async function createLegacyDatabase(): Promise<string> {
  const url = await createDatabase();
  await query(
    url,
    fs.readFileSync(path.join(LEGACY_DIR, 'database.sql'), 'utf8'),
  );
  return url;
}

const CATALOG_QUERIES = {
  extensions: `SELECT extname FROM pg_extension ORDER BY 1`,
  enums: `SELECT t.typname, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS labels
    FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid GROUP BY 1 ORDER BY 1`,
  columns: `SELECT table_name, column_name, ordinal_position, data_type, udt_name,
      character_maximum_length, numeric_precision, numeric_scale, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name <> '_prisma_migrations' ORDER BY 1, 3`,
  indexes: `SELECT indexname, indexdef FROM pg_indexes
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations' ORDER BY 1`,
  constraints: `SELECT c.relname, k.conname, pg_get_constraintdef(k.oid) AS def
    FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname <> '_prisma_migrations' ORDER BY 1, 2`,
};

/** Retrato do schema lido do catálogo do Postgres. */
export async function describeSchema(connectionString: string) {
  const entries = await Promise.all(
    Object.entries(CATALOG_QUERIES).map(
      async ([key, sql]) => [key, await query(connectionString, sql)] as const,
    ),
  );
  return Object.fromEntries(entries);
}
