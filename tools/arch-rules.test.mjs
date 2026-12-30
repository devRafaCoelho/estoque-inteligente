// Prova as regras de `.dependency-cruiser.cjs` contra as árvores de exemplo.
// Rodar: node --test tools/arch-rules.test.mjs
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const configFile = path.join(root, '.dependency-cruiser.cjs');
const fixturesDir = path.join(root, 'tools', 'arch-fixtures');
const depcruise = path.join(
  root,
  'node_modules',
  'dependency-cruiser',
  'bin',
  'dependency-cruiser.mjs',
);

const ROOTS = ['apps', 'packages', 'legacy'];
const EXTERNAL = ['zod', '@nestjs/common', '@prisma/client'];
const INSTALLED = [...EXTERNAL, 'vitest'];
const MODULES = 'apps/api/src/modules';
const SHARED = 'apps/api/src/shared';
const CONTRACTS = 'packages/contracts/src/index.ts';

// Cada caso: [origem, destino]. O destino de uma biblioteca externa é o nome dela.
const INVALID = {
  'contracts-independent': [
    [CONTRACTS, 'apps/web/src/main.jsx'],
    [CONTRACTS, 'apps/api/src/main.ts'],
    [CONTRACTS, 'legacy/api/src/app.js'],
  ],
  'no-cross-app': [
    ['apps/web/src/main.jsx', 'apps/api/src/a.ts'],
    ['apps/web/src/main.jsx', 'legacy/api/src/app.js'],
    ['apps/api/src/b.ts', 'apps/web/src/b.jsx'],
    ['legacy/api/src/b.js', 'apps/web/src/b.jsx'],
  ],
  'domain-pure': [
    'inventory/adapters/out/repo.ts',
    'inventory/application/ports/repo.port.ts',
  ]
    .map((to) => `${MODULES}/${to}`)
    .concat(`${SHARED}/config.ts`, EXTERNAL)
    .map((to) => [`${MODULES}/inventory/domain/intake.ts`, to]),
  'application-isolated': [
    [
      `${MODULES}/inventory/application/use-cases/confirm.ts`,
      `${MODULES}/inventory/adapters/out/repo.ts`,
    ],
    [`${MODULES}/inventory/application/use-cases/confirm.ts`, '@prisma/client'],
    [`${MODULES}/inventory/application/use-cases/confirm.ts`, '@nestjs/common'],
    [
      `${MODULES}/inventory/application/ports/repo.port.ts`,
      `${MODULES}/inventory/adapters/out/repo.ts`,
    ],
  ],
  'no-cross-module': [
    ['inventory/adapters/out/repo.ts', 'catalog/catalog.repository.ts'],
    ['finance/finance.service.ts', 'catalog/catalog.repository.ts'],
    ['finance/finance.service.ts', 'inventory/domain/intake.ts'],
    ['notifications/adapters/out/sender.ts', 'inventory/domain/intake.ts'],
  ].map(([from, to]) => [`${MODULES}/${from}`, `${MODULES}/${to}`]),
  'inventory-no-consumers': [
    ['inventory/inventory.module.ts', 'finance/finance.service.ts'],
    ['inventory/inventory.module.ts', 'shopping/shopping.service.ts'],
  ].map(([from, to]) => [`${MODULES}/${from}`, `${MODULES}/${to}`]),
  'legacy-bridge-only': [
    ['apps/api/src/main.ts', 'legacy/api/src/app.js'],
    [`${SHARED}/outbox.ts`, 'legacy/api/src/app.js'],
  ],
  'shared-independent': [
    [`${SHARED}/outbox.ts`, `${MODULES}/catalog/catalog.service.ts`],
    [`${SHARED}/outbox.ts`, `${MODULES}/inventory/inventory.module.ts`],
  ],
};
const CYCLES = ['packages/contracts/src/', `${SHARED}/`];
const RULES = [...Object.keys(INVALID), 'no-circular'];

function cruise(cwd) {
  const targets = ROOTS.filter((dir) => fs.existsSync(path.join(cwd, dir)));
  const args = [
    depcruise,
    ...targets,
    '--config',
    configFile,
    '--output-type',
    'json',
  ];
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      args,
      { cwd, maxBuffer: 64 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (error) reject(new Error(stderr || error.message));
        else resolve(JSON.parse(stdout));
      },
    );
  });
}

function writePackage(dir, manifest) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify(manifest));
}

// Copia a árvore e simula as dependências instaladas, para que os caminhos
// resolvidos sejam parecidos com os do repositório real.
function materialize(name, workspace) {
  const dir = path.join(workspace, name);
  fs.cpSync(path.join(fixturesDir, name), dir, { recursive: true });

  for (const lib of INSTALLED) {
    const libDir = path.join(dir, 'node_modules', lib);
    writePackage(libDir, { name: lib, main: 'index.js' });
    fs.writeFileSync(path.join(libDir, 'index.js'), 'module.exports = {};\n');
  }

  const contracts = path.join(dir, 'packages', 'contracts');
  if (fs.existsSync(path.join(dir, CONTRACTS))) {
    writePackage(contracts, {
      name: '@estoque/contracts',
      type: 'module',
      exports: { '.': './dist/index.js' },
    });
    fs.mkdirSync(path.join(contracts, 'dist'));
    fs.writeFileSync(path.join(contracts, 'dist', 'index.js'), 'export {};\n');
    const scope = path.join(dir, 'node_modules', '@estoque');
    fs.mkdirSync(scope);
    fs.symlinkSync(contracts, path.join(scope, 'contracts'), 'junction');
  }
  return dir;
}

const matches = (resolved, target) =>
  EXTERNAL.includes(target)
    ? resolved === target || resolved.includes(`node_modules/${target}/`)
    : resolved === target;

const describeAll = (violations) =>
  violations.map((v) => `${v.rule.name}: ${v.from} -> ${v.to}`).join('\n');

describe('architecture rules', () => {
  let workspace;
  const results = {};

  before(async () => {
    assert.ok(
      fs.existsSync(configFile),
      'Crie o arquivo .dependency-cruiser.cjs na raiz do repositório.',
    );
    workspace = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'arch-fixtures-')),
    );
    const names = ['valid', ...RULES.map((rule) => `invalid/${rule}`)];
    await Promise.all([
      ...names.map(async (name) => {
        results[name] = await cruise(materialize(name, workspace));
      }),
      cruise(root).then((result) => {
        results.repository = result;
      }),
    ]);
  });

  after(() => {
    if (workspace) fs.rmSync(workspace, { recursive: true, force: true });
  });

  it('declares every rule with error severity', () => {
    const { ruleSetUsed } = results.valid.summary;
    const declared = new Map(
      (ruleSetUsed?.forbidden ?? []).map((rule) => [rule.name, rule.severity]),
    );
    for (const rule of RULES) {
      assert.equal(declared.get(rule), 'error', `regra ${rule}`);
    }
  });

  it('accepts the valid tree [CA-05]', () => {
    const { violations } = results.valid.summary;
    assert.equal(violations.length, 0, describeAll(violations));
  });

  for (const [rule, edges] of Object.entries(INVALID)) {
    describe(rule, () => {
      for (const [from, to] of edges) {
        it(`reports ${from} -> ${to} [CA-05]`, () => {
          const { violations } = results[`invalid/${rule}`].summary;
          const found = violations.some(
            (v) => v.rule.name === rule && v.from === from && matches(v.to, to),
          );
          assert.ok(
            found,
            `Violações encontradas:\n${describeAll(violations)}`,
          );
        });
      }
    });
  }

  describe('no-circular', () => {
    for (const dir of CYCLES) {
      it(`reports a cycle in ${dir} [CA-05]`, () => {
        const { violations } = results['invalid/no-circular'].summary;
        const found = violations.some(
          (v) => v.rule.name === 'no-circular' && v.from.startsWith(dir),
        );
        assert.ok(found, `Violações encontradas:\n${describeAll(violations)}`);
      });
    }
  });

  it('accepts the real repository', () => {
    const { modules, summary } = results.repository;
    assert.ok(
      modules.some((m) => m.source === CONTRACTS),
      `${CONTRACTS} não foi analisado`,
    );
    assert.equal(summary.violations.length, 0, describeAll(summary.violations));
  });
});
