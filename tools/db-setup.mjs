// Carrega o schema atual no PostgreSQL local.
// Uso: pnpm db:setup
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import pg from 'pg';

const ENV_FILE = new URL('../legacy/api/.env', import.meta.url);
const SCHEMA_FILE = new URL('../legacy/api/database.sql', import.meta.url);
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

/** Aplica o schema uma única vez. Retorna `true` se aplicou. */
export async function setupDatabase(connectionString) {
  assertLocalDatabase(connectionString);

  const client = new pg.Client({
    connectionString,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    // Serializa execuções simultâneas.
    await client.query('SELECT pg_advisory_xact_lock(16016)');
    const { rows } = await client.query(
      "SELECT to_regclass('public.users') IS NOT NULL AS present",
    );
    const applied = !rows[0].present;
    if (applied) await client.query(fs.readFileSync(SCHEMA_FILE, 'utf8'));
    await client.query('COMMIT');
    return applied;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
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
    const applied = await setupDatabase(readDatabaseUrl());
    console.log(
      applied
        ? 'Schema aplicado no banco local.'
        : 'O schema já existe no banco local; nada a fazer.',
    );
  } catch (error) {
    console.error(`db:setup falhou: ${error.message || error.code}`);
    process.exitCode = 1;
  }
}
