// Roda os testes de integração da API Nest e o teste de fluxo do legado,
// sempre contra bancos locais descartáveis.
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
const nestDir = fileURLToPath(new URL('../apps/api', import.meta.url));
const contractsDir = fileURLToPath(
  new URL('../packages/contracts', import.meta.url),
);
const READY_TIMEOUT_MS = 30_000;
const TEST_TIMEOUT_MS = 120_000;
const INTEGRATION_TIMEOUT_MS = 300_000;

async function admin(connectionString, sql) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    return (await client.query(sql)).rows;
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

// Cada teste de integração cria bancos com o prefixo recebido.
async function runIntegrationTests(baseUrl) {
  assertLocalDatabase(baseUrl);
  const prefix = `it_${randomBytes(4).toString('hex')}_`;
  try {
    const run = spawn(
      process.execPath,
      [
        path.join(nestDir, 'node_modules', 'prisma', 'build', 'index.js'),
        'generate',
      ],
      { cwd: nestDir, stdio: 'ignore' },
    );
    if ((await exited(run)) !== 0) {
      throw new Error('Falha ao gerar o cliente Prisma.');
    }
    const contracts = spawn(
      process.execPath,
      [
        path.join(contractsDir, 'node_modules', 'typescript', 'bin', 'tsc'),
        '-p',
        'tsconfig.build.json',
      ],
      { cwd: contractsDir, stdio: 'inherit' },
    );
    if ((await exited(contracts)) !== 0) {
      throw new Error('Falha ao compilar os contratos.');
    }
    const tests = spawn(
      process.execPath,
      [
        path.join(nestDir, 'node_modules', 'vitest', 'vitest.mjs'),
        'run',
        '--config',
        'vitest.int.config.ts',
      ],
      {
        cwd: nestDir,
        env: {
          ...process.env,
          NODE_ENV: 'test',
          TEST_DATABASE_URL: baseUrl,
          TEST_DATABASE_PREFIX: prefix,
        },
        stdio: 'inherit',
        timeout: INTEGRATION_TIMEOUT_MS,
      },
    );
    return (await exited(tests)) ?? 1;
  } finally {
    const leftovers = await admin(
      baseUrl,
      `SELECT datname FROM pg_database WHERE starts_with(datname, '${prefix}')`,
    );
    for (const { datname } of leftovers) {
      await admin(baseUrl, `DROP DATABASE IF EXISTS ${datname} WITH (FORCE)`);
    }
  }
}

async function main() {
  const baseUrl = readDatabaseUrl();
  assertLocalDatabase(baseUrl);

  const integrationCode = await runIntegrationTests(baseUrl);
  if (integrationCode !== 0) return integrationCode;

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
