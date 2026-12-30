const MODULES = '^apps/api/src/modules/';
// `$1` no destino reaproveita o nome do módulo capturado na origem.
const FROM_MODULE = `${MODULES}([^/]+)/`;
const SAME_MODULE = `${MODULES}$1/`;
// Testes de domínio e de aplicação precisam importar o Vitest.
const SPEC = '\\.spec\\.ts$';

const forbid = (name, comment, from, to) => ({
  name,
  comment,
  severity: 'error',
  from,
  to,
});

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    forbid(
      'contracts-independent',
      'Os contratos não dependem das aplicações.',
      { path: '^packages/contracts/' },
      { path: '^(apps|legacy)/' },
    ),
    forbid(
      'no-cross-app',
      'O web não importa a API.',
      { path: '^apps/web/' },
      { path: '^(apps/api|legacy/api)/' },
    ),
    forbid(
      'no-cross-app',
      'A API não importa o web.',
      { path: '^(apps/api|legacy/api)/' },
      { path: '^apps/web/' },
    ),
    forbid(
      'legacy-bridge-only',
      'Só apps/api/src/legacy-bridge/ acessa o legado.',
      {
        path: '^apps/api/',
        pathNot: ['^apps/api/src/legacy-bridge/', '^apps/api/test/'],
      },
      { path: '^legacy/' },
    ),
    forbid(
      'no-circular',
      'Dependências circulares não são permitidas no código novo.',
      { pathNot: '^legacy/' },
      { circular: true },
    ),
    forbid(
      'domain-pure',
      'O domínio só importa do próprio domínio.',
      { path: `${FROM_MODULE}domain/`, pathNot: SPEC },
      { pathNot: `${SAME_MODULE}domain/` },
    ),
    forbid(
      'application-isolated',
      'A camada de aplicação só importa o domínio e a aplicação do módulo.',
      { path: `${FROM_MODULE}application/`, pathNot: SPEC },
      { pathNot: `${SAME_MODULE}(domain|application)/` },
    ),
    forbid(
      'no-cross-module',
      'Use o serviço público do outro módulo ou um evento de domínio.',
      { path: FROM_MODULE },
      {
        path: [`${MODULES}[^/]+/domain/`, `${MODULES}.+\\.repository\\.ts$`],
        pathNot: SAME_MODULE,
      },
    ),
    forbid(
      'inventory-no-consumers',
      'O estoque publica eventos; não conhece quem os consome (ADR-0010).',
      { path: `${MODULES}inventory/` },
      { path: `${MODULES}(finance|shopping)/` },
    ),
    forbid(
      'shared-independent',
      'O código compartilhado não depende de módulos.',
      { path: '^apps/api/src/shared/' },
      { path: MODULES },
    ),
  ],
  options: {
    // Cliente gerado pelo Prisma e saída compilada da API.
    exclude: { path: '^apps/api/(src/generated|dist)/' },
    // Não analisa o interior das bibliotecas instaladas.
    doNotFollow: { path: 'node_modules' },
    // Considera também os imports só de tipo (`import type`).
    tsPreCompilationDeps: true,
  },
};
