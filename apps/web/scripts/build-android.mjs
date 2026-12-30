/**
 * Gera o APK de depuração com o bundle local.
 * Uso: pnpm --filter @estoque/web build:android [--install]
 * Para a API local: ANDROID_API_URL=http://localhost:3001 (com `adb reverse`).
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const windows = process.platform === 'win32';

function run(command, args, cwd = root) {
  // No Windows, `pnpm` e `gradlew.bat` precisam do shell.
  const [file, rest] = windows
    ? [[command, ...args].join(' '), []]
    : [command, args];
  const result = spawnSync(file, rest, {
    cwd,
    stdio: 'inherit',
    shell: windows,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('pnpm', ['--filter', '@estoque/contracts', 'build']);
run('pnpm', ['exec', 'vite', 'build', '--mode', 'android']);
run('pnpm', ['exec', 'cap', 'sync', 'android']);
const android = path.join(root, 'android');
run(windows ? 'gradlew.bat' : './gradlew', ['assembleDebug'], android);

const apk = path.join(android, 'app/build/outputs/apk/debug/app-debug.apk');
console.log(`\nAPK gerado em ${apk}`);
if (process.argv.includes('--install')) {
  run('adb', ['install', '-r', windows ? `"${apk}"` : apk]);
}
