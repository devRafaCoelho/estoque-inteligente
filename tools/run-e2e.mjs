// Sobe a API contra um banco local descartável e roda o teste de fluxo.
// Uso: pnpm test:e2e
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  assertLocalDatabase,
  readDatabaseUrl,
  setupDatabase,
} from './db-setup.mjs';

const apiDir = fileURLToPath(new URL('../legacy/api', import.meta.url));
const apiPackage = createRequire(path.join(apiDir, 'package.json'))(
  './package.json',
);
const READY_TIMEOUT_MS = 30_000;
const TEST_TIMEOUT_MS = 120_000;

async function admin(connectionString, sql) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.on('error', reject);
    server.listen(0, () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

const exited = (child) =>
  new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve(child.exitCode);
    } else child.once('exit', (code) => resolve(code));
  });

// A API abre a porta antes de preparar o banco; espera o log de catálogos.
async function waitUntilReady(server, output) {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const log = output.join('');
    if (log.includes('Catálogos de referência garantidos')) return;
    if (server.exitCode !== null || log.includes('Falha ao aquecer')) break;
    await sleep(200);
  }
  throw new Error('A API não ficou pronta para o teste.');
}

async function main() {
  const baseUrl = readDatabaseUrl();
  assertLocalDatabase(baseUrl);

  const dbName = `e2e_${randomBytes(4).toString('hex')}`;
  const testUrl = new URL(baseUrl);
  testUrl.pathname = `/${dbName}`;

  const port = await freePort();
  // Pasta vazia como diretório de trabalho: o `.env` local não é lido.
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-'));
  const env = {
    ...process.env,
    NODE_ENV: 'test',
    PORT: String(port),
    DATABASE_URL: testUrl.href,
    JWT_SECRET: randomBytes(32).toString('hex'),
    LOG_LEVEL: 'info',
    AI_API_KEY: '',
    SMTP_HOST: '',
    GOOGLE_CLIENT_ID: '',
    VAPID_PUBLIC_KEY: '',
    VAPID_PRIVATE_KEY: '',
    BASE_URL: `http://127.0.0.1:${port}`,
  };

  await admin(baseUrl, `CREATE DATABASE ${dbName}`);
  const output = [];
  let server;
  let code = 1;
  try {
    await setupDatabase(testUrl.href);
    server = spawn(process.execPath, [path.join(apiDir, apiPackage.main)], {
      cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    server.stdout.on('data', (d) => output.push(String(d)));
    server.stderr.on('data', (d) => output.push(String(d)));
    await waitUntilReady(server, output);

    const testFile = apiPackage.scripts['test:e2e'].replace(/^node /, '');
    const test = spawn(process.execPath, [path.join(apiDir, testFile)], {
      cwd,
      env,
      stdio: 'inherit',
      timeout: TEST_TIMEOUT_MS,
    });
    code = (await exited(test)) ?? 1;
  } finally {
    if (code !== 0) console.error(output.join(''));
    if (server) {
      server.kill();
      await exited(server);
    }
    await admin(baseUrl, `DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    fs.rmSync(cwd, { recursive: true, force: true });
  }
  return code;
}

try {
  process.exitCode = await main();
} catch (error) {
  console.error(`test:e2e falhou: ${error.message || error.code}`);
  process.exitCode = 1;
}
