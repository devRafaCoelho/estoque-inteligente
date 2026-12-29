// Teste de fumaça da imagem da API, com um PostgreSQL descartável.
// Uso: docker build -f apps/api/Dockerfile -t estoque-api . && pnpm test:image [imagem]
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';
import pg from 'pg';

const image = process.argv[2] ?? 'estoque-api';
const id = `smoke-${randomBytes(4).toString('hex')}`;
const db = `${id}-db`;
const api = `${id}-api`;
const MAX_MEMORY_MB = 300;
const MAX_STOP_MS = 25_000;

const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    maxBuffer: 16 * 1024 * 1024,
  }).trim();
const attempt = (fn) => {
  try {
    return fn();
  } catch {
    return undefined;
  }
};
const hostPort = (name, port) =>
  docker('port', name, `${port}/tcp`).split('\n')[0].split(':').pop();

async function until(label, check, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return;
    await sleep(300);
  }
  throw new Error(`Tempo esgotado: ${label}`);
}

function inspectImage() {
  const sh = (cmd) =>
    docker('run', '--rm', '--entrypoint', 'sh', image, '-c', cmd);
  assert.notEqual(sh('id -u'), '0', 'a imagem roda como root');
  assert.equal(
    sh("find /app -path '*/node_modules' -prune -o -name '.env*' -print"),
    '',
    'a imagem contém arquivos .env',
  );
  assert.equal(sh('ls /app/apps'), 'api', 'a imagem contém outras aplicações');
  console.log('ok - usuário sem privilégios, sem .env e sem o web');
}

async function startApi() {
  attempt(() => docker('rm', '-f', api));
  docker(
    'run',
    '-d',
    '--name',
    api,
    '--network',
    id,
    '-p',
    '127.0.0.1::3001',
    '-e',
    `DATABASE_URL=postgresql://postgres:smoke@${db}:5432/smoke`,
    '-e',
    `JWT_SECRET=${randomBytes(32).toString('hex')}`,
    image,
  );
  let url;
  await until('subida da API', async () => {
    if (docker('inspect', '-f', '{{.State.Running}}', api) !== 'true') {
      throw new Error('O container da API encerrou durante a subida.');
    }
    url ??= `http://127.0.0.1:${hostPort(api, 3001)}`;
    return fetch(`${url}/health`).then(
      (r) => r.ok,
      () => false,
    );
  });
  return url;
}

async function stopApi() {
  const started = Date.now();
  await promisify(execFile)('docker', ['stop', '-t', '30', api]);
  const elapsed = Date.now() - started;
  assert.equal(docker('inspect', '-f', '{{.State.ExitCode}}', api), '0');
  assert.ok(elapsed < MAX_STOP_MS, `desligamento levou ${elapsed} ms`);
  return elapsed;
}

function memoryMb() {
  const usage = docker(
    'stats',
    '--no-stream',
    '--format',
    '{{.MemUsage}}',
    api,
  );
  const [, value, unit] = /^([\d.]+)([KMG])iB/.exec(usage) ?? [];
  assert.ok(value, `memória ilegível: ${usage}`);
  return Number(value) * { K: 1 / 1024, M: 1, G: 1024 }[unit];
}

async function main() {
  inspectImage();
  docker('network', 'create', id);
  let client;
  try {
    docker(
      'run',
      '-d',
      '--name',
      db,
      '--network',
      id,
      '-p',
      '127.0.0.1::5432',
      '-e',
      'POSTGRES_PASSWORD=smoke',
      '-e',
      'POSTGRES_DB=smoke',
      'postgres:17',
    );
    await until('subida do banco', () =>
      attempt(() =>
        docker('exec', db, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres'),
      ),
    );
    client = new pg.Client({
      connectionString: `postgresql://postgres:smoke@127.0.0.1:${hostPort(db, 5432)}/smoke`,
    });
    await client.connect();

    await startApi();
    const { rows } = await client.query(
      'SELECT count(*)::int AS total FROM brazilian_states',
    );
    assert.equal(rows[0].total, 27);
    console.log('ok - migrations e seed aplicados na subida');
    await stopApi();

    const url = await startApi();
    assert.match(docker('logs', api), /Nenhuma migration pendente/);
    assert.equal((await fetch(`${url}/api/docs-json`)).status, 200);
    assert.equal((await fetch(`${url}/api/product-categories`)).status, 200);
    console.log('ok - segunda subida sem migrations; Nest e legado respondem');

    await sleep(2000);
    const memory = memoryMb();
    assert.ok(memory < MAX_MEMORY_MB, `memória em repouso: ${memory} MB`);
    console.log(`ok - memória em repouso: ${Math.round(memory)} MB`);

    // Segura uma requisição no banco enquanto o SIGTERM chega.
    await client.query(
      'BEGIN; LOCK TABLE product_categories IN ACCESS EXCLUSIVE MODE',
    );
    const inFlight = fetch(`${url}/api/product-categories`).then(
      (r) => r.status,
    );
    inFlight.catch(() => {});
    await until('requisição bloqueada', async () => {
      await client.query('SELECT pg_stat_clear_snapshot()');
      const waiting = await client.query(
        "SELECT 1 FROM pg_stat_activity WHERE wait_event_type = 'Lock'",
      );
      return waiting.rowCount > 0;
    });
    const stopping = stopApi();
    stopping.catch(() => {});
    await until('início do desligamento', () =>
      docker('logs', api).includes('Iniciando o desligamento'),
    );
    await client.query('COMMIT');
    assert.equal(await inFlight, 200);
    console.log(
      `ok - SIGTERM concluiu a requisição e saiu em ${await stopping} ms`,
    );
  } catch (error) {
    try {
      execFileSync('docker', ['logs', '--tail', '80', api], {
        stdio: 'inherit',
      });
    } catch {
      // O container pode nem ter sido criado.
    }
    throw error;
  } finally {
    await client?.end().catch(() => {});
    attempt(() => docker('rm', '-f', '-v', api, db));
    attempt(() => docker('network', 'rm', id));
  }
}

try {
  await main();
} catch (error) {
  console.error(`test:image falhou: ${error.stderr || error.message}`);
  process.exitCode = 1;
}
