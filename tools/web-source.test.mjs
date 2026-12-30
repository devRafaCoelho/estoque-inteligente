// Fronteiras do web verificadas pelo ESLint.
import assert from 'node:assert/strict';
import { it } from 'node:test';
import fs from 'node:fs';
import { ESLint } from 'eslint';

const eslint = new ESLint();
const lint = async (code, filePath = 'apps/web/src/features/x/probe.ts') =>
  (await eslint.lintText(code, { filePath }))[0].messages.map((m) => m.ruleId);

it('forbids device APIs outside platform [CA-07]', async () => {
  assert.deepEqual(await lint("sessionStorage.getItem('a');"), [
    'no-restricted-globals',
  ]);
  assert.deepEqual(await lint("window.open('a');"), [
    'no-restricted-properties',
  ]);
  assert.deepEqual(await lint("import '@zxing/browser';"), [
    'no-restricted-imports',
  ]);
  assert.deepEqual(
    await lint("sessionStorage.getItem('a');", 'apps/web/src/platform/p.ts'),
    [],
  );
});

it('forbids direct fetch in features', async () => {
  assert.deepEqual(await lint("fetch('/a');"), ['no-restricted-syntax']);
});

it('keeps the web source free of JavaScript and Yup [CA-06]', () => {
  const files = fs.readdirSync('apps/web/src', { recursive: true });
  assert.deepEqual(
    files.filter((f) => /\.[cm]?jsx?$/.test(f)),
    [],
  );
  const pkg = JSON.parse(fs.readFileSync('apps/web/package.json', 'utf8'));
  assert.equal(pkg.dependencies.yup, undefined);
});
