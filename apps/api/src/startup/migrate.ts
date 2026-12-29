import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { childEnv } from '../shared/config/load-config.js';
import type { AppLogger } from '../shared/logging/logger.js';

// Mesma profundidade em `src/startup` e `dist/startup`.
const API_DIR = fileURLToPath(new URL('../..', import.meta.url));
const MIGRATIONS_DIR = path.join(API_DIR, 'prisma', 'migrations');

export interface MigrationRecord {
  name: string;
  finished: boolean;
  rolledBack: boolean;
}

export type DatabaseState =
  { history: null; hasTables: boolean } | { history: MigrationRecord[] };

export class MigrationError extends Error {
  override name = 'MigrationError';
}

/** Migrations que exigem a CLI do Prisma, inclusive as que falharam antes. */
export function pendingMigrations(
  available: string[],
  state: DatabaseState,
): string[] {
  if (state.history === null) {
    if (state.hasTables) {
      throw new MigrationError(
        'O banco tem tabelas e nenhum histórico de migrations. Adote a baseline manualmente com `prisma migrate resolve --applied 0_baseline`.',
      );
    }
    return available;
  }
  const active = state.history.filter((m) => !m.rolledBack);
  const applied = new Set(active.filter((m) => m.finished).map((m) => m.name));
  const failed = active.filter((m) => !m.finished).map((m) => m.name);
  return [...new Set([...failed, ...available.filter((m) => !applied.has(m))])];
}

function listMigrations(dir: string): string[] {
  const names = fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  if (names.length === 0)
    throw new MigrationError('Nenhuma migration encontrada.');
  return names;
}

async function readState(connectionString: string): Promise<DatabaseState> {
  // O Neon pode levar alguns segundos para acordar.
  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 30_000,
  });
  await client.connect();
  try {
    const { rows } = await client.query<{ history: boolean; tables: boolean }>(
      `SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS history,
              EXISTS (SELECT 1 FROM pg_tables WHERE schemaname = 'public') AS tables`,
    );
    if (!rows[0]?.history) {
      return { history: null, hasTables: rows[0]?.tables ?? false };
    }
    const history = await client.query<MigrationRecord>(
      `SELECT migration_name AS name,
              finished_at IS NOT NULL AS finished,
              rolled_back_at IS NOT NULL AS "rolledBack"
         FROM _prisma_migrations`,
    );
    return { history: history.rows };
  } finally {
    await client.end();
  }
}

function runNode(args: string[], databaseUrl: string, label: string) {
  return new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: API_DIR,
      env: childEnv(databaseUrl),
      stdio: ['ignore', 'inherit', 'inherit'],
    });
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new MigrationError(`${label} falhou (código ${code}).`)),
    );
  });
}

async function deploy(databaseUrl: string, migrationsDir: string) {
  // Configuração temporária: não depende de `prisma.config.ts` na imagem.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'migrate-'));
  const config = path.join(dir, 'prisma.config.mjs');
  fs.writeFileSync(
    config,
    `export default {
  schema: ${JSON.stringify(path.join(API_DIR, 'prisma', 'schema.prisma'))},
  migrations: { path: ${JSON.stringify(migrationsDir)} },
  datasource: { url: process.env.DATABASE_URL },
};`,
  );
  try {
    const cli = path.join(
      API_DIR,
      'node_modules',
      'prisma',
      'build',
      'index.js',
    );
    await runNode(
      [cli, 'migrate', 'deploy', '--config', config],
      databaseUrl,
      'prisma migrate deploy',
    );
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const seed = (databaseUrl: string) =>
  runNode([path.join(API_DIR, 'dist', 'seed.js')], databaseUrl, 'O seed');

export interface MigrateOptions {
  databaseUrl: string;
  logger: AppLogger;
  migrationsDir?: string;
  deploy?: typeof deploy;
  seed?: typeof seed;
}

/** Aplica migrations pendentes e o seed (ADR-0021). Devolve as aplicadas. */
export async function migrateDatabase(
  options: MigrateOptions,
): Promise<string[]> {
  const { databaseUrl, logger, migrationsDir = MIGRATIONS_DIR } = options;
  const available = listMigrations(migrationsDir);
  const pending = pendingMigrations(available, await readState(databaseUrl));
  if (pending.length === 0) {
    logger.info('Nenhuma migration pendente');
    return [];
  }
  logger.info({ migrations: pending }, 'Aplicando migrations');
  await (options.deploy ?? deploy)(databaseUrl, migrationsDir);
  await (options.seed ?? seed)(databaseUrl);
  logger.info({ migrations: pending }, 'Migrations e seed aplicados');
  return pending;
}
