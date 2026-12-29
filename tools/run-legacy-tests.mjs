// Roda cada `tests/*.test.mjs` do pacote atual num processo separado.
// Uso (dentro do pacote): node ../../tools/run-legacy-tests.mjs [--exclude <arquivo>]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const TIMEOUT_MS = 60_000;

// Só o necessário para o Node rodar. Variáveis da aplicação herdadas do
// terminal ficam de fora, para o resultado ser igual localmente e no CI.
const INHERITED = new Set([
  'PATH',
  'PATHEXT',
  'SYSTEMROOT',
  'WINDIR',
  'COMSPEC',
  'TEMP',
  'TMP',
  'TMPDIR',
  'HOME',
  'USERPROFILE',
  'LANG',
  'TZ',
]);

const env = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([key]) =>
      INHERITED.has(key.toUpperCase()),
    ),
  ),
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://localhost/test',
  JWT_SECRET: 'test-secret',
};

const { values } = parseArgs({
  options: { exclude: { type: 'string', multiple: true, default: [] } },
});

const files = fs
  .readdirSync('tests')
  .filter((f) => f.endsWith('.test.mjs') && !values.exclude.includes(f))
  .sort();

if (files.length === 0) {
  console.error('Nenhum teste encontrado em tests/.');
  process.exit(1);
}

// Pasta de trabalho vazia: o dotenv procura o `.env` a partir dela.
const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'legacy-tests-'));

const failed = [];
for (const file of files) {
  const result = spawnSync(process.execPath, [path.resolve('tests', file)], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: TIMEOUT_MS,
  });
  if (result.status === 0) {
    console.log(`ok    ${file}`);
  } else {
    failed.push(file);
    console.error(`FALHA ${file}`);
    console.error(result.stdout, result.stderr, result.error?.message ?? '');
  }
}

fs.rmSync(cwd, { recursive: true, force: true });

console.log(`${files.length - failed.length}/${files.length} testes passaram`);
if (failed.length > 0) process.exit(1);
