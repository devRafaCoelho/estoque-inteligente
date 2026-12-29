// Recompila a API Nest e a inicia. O `node --watch-path` reinicia este
// processo a cada mudança, porque o Node não executa decorators direto do TypeScript.
// Uso (dentro de apps/api): node --watch-path=./src ../../tools/dev-api.mjs
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(path.resolve('package.json'));
const tsc = require.resolve('typescript/bin/tsc');
const result = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.build.json'], {
  stdio: 'inherit',
});
if (result.status !== 0) process.exit(result.status ?? 1);

await import(pathToFileURL(path.resolve('dist/main.js')).href);
