// Prepara o banco local com as migrations e o seed do Prisma.
// Uso: pnpm db:setup
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv, promisify } from 'node:util';
import pg from 'pg';

const ENV_FILE = new URL('../legacy/api/.env', import.meta.url);
const API_DIR = fileURLToPath(new URL('../apps/api', import.meta.url));
const CONTRACTS_DIR = path.resolve(API_DIR, '../../packages/contracts');
const BASELINE = '0_baseline';

// Chama os binários pelo Node, sem shell, para funcionar também no Windows.
function runNode(args, env = process.env, cwd = API_DIR) {
  return promisify(execFile)(process.execPath, args, {
    cwd,
    env,
    maxBuffer: 16 * 1024 * 1024,
  });
}

const bin = (...parts) => path.join(API_DIR, 'node_modules', ...parts);

function prisma(connectionString, ...args) {
  return runNode([bin('prisma', 'build', 'index.js'), ...args], {
    ...process.env,
    DATABASE_URL: connectionString,
  });
}

/** Gera o cliente Prisma e compila a API, incluindo o seed. */
export async function buildApi() {
  await runNode(
    [bin('typescript', 'bin', 'tsc'), '-p', 'tsconfig.build.json'],
    process.env,
    CONTRACTS_DIR,
  );
  await runNode([bin('prisma', 'build', 'index.js'), 'generate']);
  await runNode([bin('typescript', 'bin', 'tsc'), '-p', 'tsconfig.build.json']);
}
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1']);

/** Recusa qualquer URL que não aponte para um banco local. */
export function assertLocalDatabase(connectionString) {
  if (!connectionString) {
    throw new Error('Defina DATABASE_URL no ambiente ou em legacy/api/.env.');
  }
  let url;
  try {
    url = new URL(connectionString);
  } catch {
    // A mensagem não inclui a URL, que pode conter senha.
    throw new Error('DATABASE_URL inválida.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('DATABASE_URL precisa usar postgres:// ou postgresql://.');
  }
  // O driver `pg` deixa parâmetros da query sobrescreverem o host.
  const overridesHost = ['host', 'hostaddr'].some((p) =>
    url.searchParams.has(p),
  );
  if (!LOCAL_HOSTS.has(url.hostname) || overridesHost) {
    throw new Error(
      'Recusado: db:setup só aceita bancos em localhost ou 127.0.0.1.',
    );
  }
}

/**
 * Aplica as migrations pendentes e o seed. Um banco criado pelo antigo
 * `database.sql` tem a baseline apenas registrada.
 * Retorna `true` se adotou um banco existente.
 */
export async function setupDatabase(connectionString, { built = false } = {}) {
  assertLocalDatabase(connectionString);
  if (!built) await buildApi();

  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  try {
    // Serializa execuções simultâneas, inclusive a adoção da baseline.
    await client.query('SELECT pg_advisory_lock(16016)');
    const { rows } = await client.query(
      `SELECT to_regclass('public.users') IS NOT NULL AS legacy,
              to_regclass('public._prisma_migrations') IS NOT NULL AS history`,
    );
    const adopted = rows[0].legacy && !rows[0].history;
    if (adopted) {
      await prisma(
        connectionString,
        'migrate',
        'resolve',
        '--applied',
        BASELINE,
      );
    }
    await prisma(connectionString, 'migrate', 'deploy');
    await prisma(connectionString, 'db', 'seed');
    return adopted;
  } finally {
    await client.end();
  }
}

export function readDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (!fs.existsSync(ENV_FILE)) return undefined;
  return parseEnv(fs.readFileSync(ENV_FILE, 'utf8')).DATABASE_URL;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    const adopted = await setupDatabase(readDatabaseUrl());
    console.log(
      adopted
        ? 'Banco existente adotado; migrations e seed aplicados.'
        : 'Migrations e seed aplicados no banco local.',
    );
  } catch (error) {
    console.error(
      `db:setup falhou: ${error.stderr || error.message || error.code}`,
    );
    process.exitCode = 1;
  }
}
