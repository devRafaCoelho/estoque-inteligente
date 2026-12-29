# 003 — Tasks: Esqueleto da API Nest e migrations

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container) e GitHub Actions
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-024, EI-039 |
| CA-02 | EI-025 |
| CA-03 | EI-026, EI-027 |
| CA-04 | EI-027, EI-030 |
| CA-05 | EI-028 |
| CA-06 | EI-029 |
| CA-07 | EI-030 |
| CA-08 | EI-031, EI-035, EI-036 |
| CA-09 | EI-023, EI-034 |
| CA-10 | EI-031, EI-033, EI-034 |
| CA-11 | EI-023, EI-033 |
| CA-12 | EI-032, EI-036 |
| CA-13 | EI-036 |
| CA-14 | EI-036 |
| CA-15 | EI-037 |
| CA-16 | EI-038 |
| CA-17 | EI-026, EI-039 |
| CA-18 | EI-039 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `chore/ei-023-api-skeleton` | EI-023, EI-024 | [#14](https://github.com/devRafaCoelho/estoque-inteligente/pull/14) |
| `feat/ei-025-api-config` | EI-025 | [#15](https://github.com/devRafaCoelho/estoque-inteligente/pull/15) |
| `feat/ei-026-prisma-baseline` | EI-026, EI-027 | [#16](https://github.com/devRafaCoelho/estoque-inteligente/pull/16) |
| `feat/ei-028-triggers-and-seed` | EI-028, EI-029, EI-030, EI-031 | [#17](https://github.com/devRafaCoelho/estoque-inteligente/pull/17) |
| `feat/ei-032-api-logging` | EI-032 | [#18](https://github.com/devRafaCoelho/estoque-inteligente/pull/18) |
| `feat/ei-033-api-errors` | EI-033, EI-034 | [#19](https://github.com/devRafaCoelho/estoque-inteligente/pull/19) |
| `feat/ei-035-api-health-auth` | EI-035, EI-036, EI-037 | [#20](https://github.com/devRafaCoelho/estoque-inteligente/pull/20) |
| `feat/ei-038-api-openapi` | EI-038, EI-039 | [#21](https://github.com/devRafaCoelho/estoque-inteligente/pull/21) |

---

## Contratos e base da API

- [x] **EI-023. Criar o contrato de erro RFC 9457**
  - **Atende:** CA-09, CA-11 (RF-09, RF-10)
  - **Camada:** contracts
  - **Modo:** agente
  - **Depende de:** —
  - **Problema:** Não existe schema para as respostas de erro.
  - **Onde:** `packages/contracts/src/problem-details.ts` (novo); `packages/contracts/src/index.ts` (alterar).
  - **Fix:** Definir `FieldErrorSchema` (`field`, `message`) e `ProblemDetailsSchema` com `type`, `title`, `status`, `detail`, `instance`, `errors` opcional, `error` e `details` opcional (lista de mensagens ou objeto).
  - **Precedente:** `packages/contracts/src/health.ts`.
  - **Conceito:** —
  - **Aceite:** Schemas e tipos exportados pelo pacote.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/problem-details.spec.ts` (criar):
    1. Dado um erro com os campos obrigatórios quando valido então é aceito.
    2. Dado um erro sem `detail` ou sem `error` quando valido então é recusado.
    3. Dado `details` em lista ou em objeto quando valido então ambos são aceitos.
  - **Done:** `FieldErrorSchema`, `ProblemDetailsSchema` e seus tipos exportados por `@estoque/contracts`.
  - **Resultado:** pass — `pnpm --filter @estoque/contracts test` (10/10). Gate: `pnpm verify` passou.
  - **Achados:** —

- [x] **EI-024. Montar o pacote `@estoque/api`**
  - **Atende:** CA-01 (RF-01, RNF-03)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-023
  - **Problema:** `apps/api` só tem um README.
  - **Onde:** `apps/api/package.json`, `apps/api/tsconfig*.json`, `apps/api/vitest.config.ts`, `apps/api/src/main.ts`, `apps/api/src/app.module.ts`, `apps/api/src/app.setup.ts` (novos); `package.json` da raiz, linhas 5–15 (alterar).
  - **Fix:** Criar o pacote ESM com Nest 12 e adapter Express, decorators ligados no `tsconfig` e Vitest preservando metadados. `pnpm dev` da raiz compila os contratos antes. A porta provisória é 3002. Atualizar `apps/api/README.md`.
  - **Precedente:** `packages/contracts/package.json` e `tsconfig.build.json`.
  - **Conceito:** —
  - **Aceite:** `pnpm verify` e `pnpm build` incluem o pacote e `pnpm dev` sobe as duas APIs e o web.
  - **Validação:** unit
  - **Teste:** `apps/api/src/app.module.spec.ts` (criar):
    1. Dado um provider injetado por tipo quando o módulo de teste é criado então a dependência chega preenchida.
    2. Dado o repositório quando rodo `pnpm build` então `apps/api/dist/main.js` existe.
  - **Done:** Pacote `@estoque/api` com Nest 12.8 em ESM, `tsc`, Vitest com metadados de decorators e `tools/dev-api.mjs`; `pnpm dev` da raiz compila os contratos antes.
  - **Resultado:** pass — `pnpm --filter @estoque/api test` (2/2); `pnpm build` gerou `apps/api/dist/main.js`; `pnpm dev` respondeu nas portas 3001, 3002 e 5173. Gate: `pnpm verify` passou.
  - **Achados:** O Node não executa decorators direto do TypeScript, então `tools/dev-api.mjs` recompila com `tsc` a cada reinício.


## Configuração

- [x] **EI-025. Validar e injetar a configuração**
  - **Atende:** CA-02 (RF-02, RNF-02)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-024
  - **Problema:** A API ainda não lê nem valida variáveis de ambiente.
  - **Onde:** `apps/api/src/shared/config/` (novo); `apps/api/.env.example` (novo); `apps/api/src/main.ts` e `app.module.ts` (alterar).
  - **Fix:** O usuário escreve o schema Zod e o módulo global que entrega a configuração tipada. O agente prepara o carregamento do `.env` e o `.env.example`. Erros citam só o nome da variável.
  - **Precedente:** `legacy/api/src/config/env.js`.
  - **Conceito:** SOLID e inversão de dependência — `04-arquitetura.md` §2
  - **Aceite:** Configuração inválida encerra o processo; `process.env` só é lido nesse módulo.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/config/config.spec.ts` (criar):
    1. Dado variáveis válidas quando carrego então recebo valores tipados e os padrões.
    2. Dado `JWT_SECRET` ausente quando carrego então o erro cita `JWT_SECRET`.
    3. Dado `DATABASE_URL` inválida quando carrego então o erro não contém o valor.
    4. Dado `LOG_LEVEL=http` quando carrego então o nível é `debug`.
  - **Done:** `src/shared/config/` com schema Zod, `loadConfig()` e `ConfigModule` global; `apps/api/.env.example`.
  - **Resultado:** pass — `vitest run src/shared/config/config.spec.ts` (10/10); `node dist/main.js` com configuração inválida saiu com código 1 citando só `DATABASE_URL` e `JWT_SECRET`. Gate: `pnpm verify` passou.
  - **Achados:** Uma regra de ESLint em `apps/api/eslint.config.js` impede o uso de `process.env` fora de `shared/config`.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.


## Persistência

- [x] **EI-026. Preparar o Prisma e os testes de integração**
  - **Atende:** CA-03, CA-17 (RF-03, RF-04, RN-01, RF-15, RNF-04)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-025
  - **Problema:** Não há Prisma no projeto nem onde rodar testes com banco.
  - **Onde:** `apps/api/prisma.config.ts` (novo); `tools/run-e2e.mjs` (alterar); `.gitignore`, `eslint.config.js`, `.prettierignore`, `.dependency-cruiser.cjs`, `pnpm-workspace.yaml` (alterar).
  - **Fix:** Instalar Prisma 7 com major fixa e `@prisma/adapter-pg`. Ignorar `src/generated/` nas ferramentas e gerar o cliente antes de typecheck, build e testes. Separar `*.int.spec.ts` do `pnpm test` e rodá-los em `pnpm test:e2e`, com bancos descartáveis e recusando host remoto.
  - **Precedente:** `tools/run-e2e.mjs` e `assertLocalDatabase` em `tools/db-setup.mjs`.
  - **Conceito:** —
  - **Aceite:** `pnpm test:e2e` roda os testes de integração e remove os bancos criados.
  - **Validação:** manual
  - **Teste:** Comandos locais e CI do PR:
    1. Dado um teste de integração falhando quando rodo `pnpm test:e2e` então o comando falha.
    2. Dado nenhum banco disponível quando rodo `pnpm verify` então passa.
  - **Done:** Prisma 7.10.1 fixado, `prisma.config.ts`, `vitest.int.config.ts` e `test/database.ts`; `tools/run-e2e.mjs` roda `*.int.spec.ts` e remove os bancos criados.
  - **Resultado:** pass — Um teste de integração temporário falhando fez `pnpm test:e2e` sair com 1 e nenhum banco `it_*` sobrou; `pnpm verify` roda sem banco. Gate: `pnpm verify` passou.
  - **Achados:** `tools/run-e2e.mjs` também compila `@estoque/contracts`, porque o job `e2e` do CI não faz build.

- [x] **EI-027. Mapear o schema e criar a baseline**
  - **Atende:** CA-03, CA-04 (RF-03, RF-04, RN-01)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-026
  - **Problema:** O schema não tem modelo Prisma nem histórico de migrations.
  - **Onde:** `apps/api/prisma/schema.prisma` e `apps/api/prisma/migrations/0_baseline/migration.sql` (novos).
  - **Fix:** O usuário conduz `prisma db pull`, a criação da baseline a partir de `database.sql` e a adoção de um banco existente com `migrate resolve`. O agente faz a renomeação mecânica dos modelos com `@@map`/`@map`.
  - **Precedente:** `legacy/api/database.sql`.
  - **Conceito:** ORM e migrations — `07-banco-de-dados.md` §4
  - **Aceite:** Baseline equivalente ao schema atual e todos os modelos legíveis pelo Prisma.
  - **Validação:** integration
  - **Teste:** `apps/api/prisma/baseline.int.spec.ts` (criar):
    1. Dado um banco vazio quando aplico a baseline então o catálogo do Postgres é igual ao de um banco criado por `database.sql`.
    2. Dado um banco existente com dados quando adoto a baseline então os dados permanecem.
    3. Dado o banco migrado quando consulto cada modelo então nenhuma consulta falha.
  - **Done:** `prisma/schema.prisma` com 27 modelos e 13 enums; `prisma/migrations/0_baseline/migration.sql` idêntico a `database.sql`.
  - **Resultado:** pass — `pnpm test:e2e` — `prisma/baseline.int.spec.ts` (4/4), incluindo `prisma migrate diff` vazio entre o banco migrado e o schema. Gate: `pnpm verify` passou.
  - **Achados:**
    - Os modelos de catálogo se chamam `ProductCategoryOption` e `StockUnitOption`, porque os enums já usam `ProductCategory` e `StockUnit`.
    - O `db pull` tratava o índice único parcial de `shopping_lists` como relação um para um; virou `@@unique` com `where` para manter a relação um para muitos.
    - Os índices parciais exigem `previewFeatures = ["partialIndexes"]`.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.


## Triggers, seed e acesso ao banco

- [x] **EI-028. Criar a trigger `set_updated_at`**
  - **Atende:** CA-05 (RF-05)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-027
  - **Problema:** `updated_at` depende de cada `UPDATE` lembrar de preenchê-lo.
  - **Onde:** `apps/api/prisma/migrations/<data>_add_updated_at_triggers/migration.sql` (novo).
  - **Fix:** O usuário escreve a função e as triggers `BEFORE UPDATE` nas oito tabelas listadas no design. Conferir que o SQL não remove índices existentes.
  - **Precedente:** —
  - **Conceito:** Triggers — `07-banco-de-dados.md` §3
  - **Aceite:** Toda tabela com `updated_at` tem a trigger.
  - **Validação:** integration
  - **Teste:** `apps/api/prisma/updated-at.int.spec.ts` (criar):
    1. Dado uma linha em cada uma das oito tabelas quando atualizo sem informar `updated_at` então a data avança.
    2. Dado o schema migrado quando listo as colunas `updated_at` então nenhuma ficou sem trigger.
  - **Done:** Migration `20261229140000_add_updated_at_triggers` com a função `set_updated_at()` e oito triggers `BEFORE UPDATE`.
  - **Resultado:** pass — `pnpm test:e2e` — `prisma/updated-at.int.spec.ts` (9/9). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-029. Criar o seed dos catálogos**
  - **Atende:** CA-06 (RF-06)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-027
  - **Problema:** Os catálogos só são preenchidos no boot do legado.
  - **Onde:** `apps/api/prisma/seed.ts` (novo); `apps/api/prisma.config.ts` (alterar).
  - **Fix:** Copiar os valores do legado e gravar com upsert numa transação, ligado a `prisma db seed`.
  - **Precedente:** `legacy/api/src/bootstrap/ensureReferenceData.js`.
  - **Conceito:** —
  - **Aceite:** Seed idempotente com os mesmos dados do legado.
  - **Validação:** integration
  - **Teste:** `apps/api/prisma/seed.int.spec.ts` (criar):
    1. Dado um banco migrado quando rodo o seed duas vezes então há 9 categorias, 10 unidades e 27 UFs.
    2. Dado outro banco preenchido pelo legado quando comparo então o conteúdo é igual.
  - **Done:** `seedCatalogs()` com upsert numa transação, ligado a `prisma db seed` por `prisma/seed.ts`.
  - **Resultado:** pass — `pnpm test:e2e` — `prisma/seed.int.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** A lógica fica em `src/shared/database/seed-catalogs.ts` e a entrada compilada em `src/seed.ts`, para o seed ir compilado no container da spec 004. `prisma/seed.ts` chama `dist/seed.js`.

- [x] **EI-030. Preparar o banco local pelas migrations**
  - **Atende:** CA-04, CA-07 (RF-04, RN-01, RF-07, RN-03)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-028, EI-029
  - **Problema:** `pnpm db:setup` e o e2e ainda carregam `database.sql`.
  - **Onde:** `tools/db-setup.mjs` e `tools/db-setup.test.mjs` (alterar); `tools/run-e2e.mjs`, linha 97 (alterar).
  - **Fix:** Manter a recusa de host remoto, adotar a baseline quando houver tabelas sem histórico, rodar `migrate deploy` e o seed. Chamar o Prisma de forma compatível com Windows.
  - **Precedente:** `tools/db-setup.mjs`.
  - **Conceito:** —
  - **Aceite:** Banco local e e2e usam migrations.
  - **Validação:** integration
  - **Teste:** `tools/db-setup.test.mjs` (manter) + `pnpm test:e2e`:
    1. Dado um banco local antigo quando rodo `pnpm db:setup` então a baseline é adotada e os dados ficam.
    2. Dado o banco migrado quando rodo o teste de fluxo do legado então passa.
  - **Done:** `tools/db-setup.mjs` adota a baseline quando preciso, roda `migrate deploy` e o seed; `tools/run-e2e.mjs` usa o mesmo caminho.
  - **Resultado:** pass — `node --test tools/db-setup.test.mjs` (7/7); `pnpm test:e2e` — `test/db-setup.int.spec.ts` (2/2) e fluxo do legado (25/25); `pnpm db:setup` adotou o banco local existente. Gate: `pnpm verify` passou.
  - **Achados:** `buildApi()` em `tools/db-setup.mjs` compila contratos e API antes do seed.

- [x] **EI-031. Injetar o acesso ao banco**
  - **Atende:** CA-08, CA-10 (RF-08, RF-12, RF-09, RF-10, RNF-01)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-027
  - **Problema:** Os futuros repositórios não têm como obter o cliente Prisma.
  - **Onde:** `apps/api/src/shared/database/` (novo); `apps/api/src/app.module.ts` (alterar).
  - **Fix:** O usuário escreve o módulo e o serviço do Prisma, com conexão sob demanda e fechamento no encerramento, separando o acesso a dados da camada HTTP.
  - **Precedente:** `legacy/api/src/config/db.js`.
  - **Conceito:** Camadas — `04-arquitetura.md` §3
  - **Aceite:** Serviço injetável que não impede a subida com o banco fora do ar.
  - **Validação:** integration
  - **Teste:** `apps/api/src/shared/database/prisma.service.int.spec.ts` (criar):
    1. Dado o banco migrado quando consulto pelo serviço então recebo dados.
    2. Dado o banco indisponível quando a aplicação inicia então ela sobe.
  - **Done:** `DatabaseModule` global e `PrismaService`, com conexão sob demanda e `$disconnect` no encerramento.
  - **Resultado:** pass — `pnpm test:e2e` — `src/shared/database/prisma.service.int.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.


## Logs

- [x] **EI-032. Adicionar logs com id de correlação**
  - **Atende:** CA-12 (RF-11, RNF-01)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-025
  - **Problema:** A API usa o logger padrão e não correlaciona requisições.
  - **Onde:** `apps/api/src/shared/logging/` (novo); `apps/api/src/main.ts` e `app.setup.ts` (alterar).
  - **Fix:** O usuário configura o `nestjs-pino`, a geração e validação de `X-Request-Id` e os campos registrados. `userId` passa a ser preenchido quando o guard existir (EI-036).
  - **Precedente:** `legacy/api/src/middlewares/requestLogger.js`.
  - **Conceito:** Logs estruturados — `08-observabilidade.md` §2
  - **Aceite:** Um log por requisição, com o mesmo id da resposta e sem dados sensíveis.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/logging/logging.spec.ts` (criar):
    1. Dado uma requisição sem id quando responde então recebe um UUID igual ao do log.
    2. Dado um id inválido ou longo demais quando chega então é substituído.
    3. Dado token, corpo e query string quando o log é escrito então nenhum deles aparece.
  - **Done:** `src/shared/logging/` com pino, `nestjs-pino` e `X-Request-Id`; `test/test-app.ts` para subir a API nos testes.
  - **Resultado:** pass — `vitest run src/shared/logging/logging.spec.ts` (5/5); saída legível conferida em desenvolvimento. Gate: `pnpm verify` passou.
  - **Achados:** O middleware do `pino-http` é montado em `app.setup.ts`, antes dos demais, e o `nestjs-pino` usa `useExisting`. Assim rotas inexistentes e falhas de leitura do corpo também recebem id e log.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.


## Erros e validação

- [x] **EI-033. Responder erros em RFC 9457**
  - **Atende:** CA-10, CA-11 (RF-09, RF-10, RNF-01)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-032
  - **Problema:** Os erros saem no formato padrão do Nest.
  - **Onde:** `apps/api/src/shared/errors/` e `apps/api/test/` (novos); `apps/api/src/app.setup.ts` (alterar).
  - **Fix:** O usuário escreve o filtro global e o mapeamento de status. O agente prepara o controller de teste. Incluir os campos de compatibilidade e o registro que liga erros de domínio a status.
  - **Precedente:** `legacy/api/src/middlewares/errorHandler.js`.
  - **Conceito:** Erros RFC 9457 — `06-api-rest.md` §5
  - **Aceite:** Todo erro segue `ProblemDetailsSchema`.
  - **Validação:** contract
  - **Teste:** `apps/api/src/shared/errors/problem-details.filter.spec.ts` (criar):
    1. Dado uma `HttpException` quando lançada então a resposta é `application/problem+json` válida e `error` é igual a `detail`.
    2. Dado um erro inesperado quando lançado então recebo `500` genérico sem stack.
    3. Dado violação de unicidade quando lançada então recebo `409` sem detalhe do banco.
  - **Done:** `src/shared/errors/` com `ProblemDetailsFilter` global, `DomainErrorRegistry` e `ProblemException`; `test/probe.controller.ts`.
  - **Resultado:** pass — `vitest run src/shared/errors/problem-details.filter.spec.ts` (8/8); uma violação real de unicidade no Postgres também virou 409 em `prisma.service.int.spec.ts`. Gate: `pnpm verify` passou.
  - **Achados:** O filtro é registrado por `APP_FILTER` no `ErrorsModule`, para receber o registro e o logger por injeção. Mensagens geradas pelo framework são trocadas por textos em português.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-034. Validar entrada e saída com os contratos**
  - **Atende:** CA-09, CA-10 (RF-09, RF-10, RNF-01)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-033
  - **Problema:** As rotas ainda não usam os schemas compartilhados.
  - **Onde:** `apps/api/src/shared/validation/` (novo); `docs/02-arquitetura.md`, linha 171, e `.cursor/rules/api-convencoes.mdc`, linha 10 (alterar).
  - **Fix:** Registrar os recursos globais de Standard Schema, com `422`, `errors[]`, `details` e mensagens em português. Trocar as menções ao `nestjs-zod`.
  - **Precedente:** `legacy/api/src/middlewares/validateSchema.js`.
  - **Conceito:** —
  - **Aceite:** Validação global ativa e documentação alinhada ao ADR-0019.
  - **Validação:** contract
  - **Teste:** `apps/api/src/shared/validation/validation.spec.ts` (criar):
    1. Dado um corpo inválido quando envio então recebo `422` com os campos em `errors[]` e mensagens em `details`.
    2. Dado um campo desconhecido quando envio então ele é descartado.
    3. Dado uma resposta fora do contrato quando a rota responde então recebo `500`.
  - **Done:** `ValidationModule` com `StandardSchemaValidationPipe` e `StandardSchemaSerializerInterceptor` globais e mensagens em pt-BR; menções ao `nestjs-zod` substituídas.
  - **Resultado:** pass — `vitest run src/shared/validation/validation.spec.ts` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** O `StandardSchemaSerializerInterceptor` valida cada item de uma lista separadamente; para respostas em lista, `@SerializeOptions` deve receber o schema do item.


## Health, autenticação e CORS

- [x] **EI-035. Expor `GET /health`**
  - **Atende:** CA-08 (RF-08, RF-12)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-034
  - **Problema:** A API não tem rota de saúde.
  - **Onde:** `apps/api/src/shared/health/` (novo).
  - **Fix:** Criar o controller com `HealthResponseSchema` e excluir a rota do log de requisições.
  - **Precedente:** `legacy/api/src/app.js`, linha 32.
  - **Conceito:** —
  - **Aceite:** `/health` responde sem tocar no banco.
  - **Validação:** contract
  - **Teste:** `apps/api/src/shared/health/health.controller.spec.ts` (criar):
    1. Dado o banco indisponível quando chamo `/health` então recebo `200` válido pelo contrato.
  - **Done:** `HealthController` em `GET /health`, fora do log de requisições.
  - **Resultado:** pass — `vitest run src/shared/health/health.controller.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —

- [x] **EI-036. Proteger as rotas com JWT**
  - **Atende:** CA-08, CA-12, CA-13, CA-14 (RF-08, RF-12, RF-11, RNF-01, RN-04)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-035
  - **Problema:** Não há autenticação na API nova.
  - **Onde:** `apps/api/src/shared/auth/` (novo); `apps/api/src/shared/health/` e `apps/api/src/shared/logging/` (alterar).
  - **Fix:** O usuário escreve o guard global, `@Public()` e `@CurrentUser()`, fixando HS256. Marcar `/health` como pública e incluir `userId` no log.
  - **Precedente:** `legacy/api/src/middlewares/validateAuthentication.js` e `src/helpers/signToken.js`.
  - **Conceito:** Autenticação e segurança — `06-api-rest.md` §8
  - **Aceite:** Rotas protegidas por padrão e tokens do legado aceitos.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/auth/jwt-auth.guard.spec.ts` (criar):
    1. Dado um token assinado pelo legado quando chamo a rota de teste então recebo `id` e `email`.
    2. Dado token ausente, expirado, com assinatura errada ou outro algoritmo quando chamo então recebo `401`.
    3. Dado `/health` sem token quando chamo então recebo `200`.
  - **Done:** `JwtAuthGuard` global com HS256 fixo, `@Public()`, `@CurrentUser()` e `userId` no log.
  - **Resultado:** pass — `vitest run src/shared/auth/jwt-auth.guard.spec.ts` (7/7), com token assinado pelo `signToken` real do legado. Gate: `pnpm verify` passou.
  - **Achados:** Além do que o legado confere, o guard exige `sub` e `email` no token. O legado sempre emite os dois.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-037. Configurar o CORS**
  - **Atende:** CA-15 (RF-13)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-025
  - **Problema:** O navegador ainda não tem liberação para chamar a API.
  - **Onde:** `apps/api/src/app.setup.ts` (alterar).
  - **Fix:** Aceitar as origens de `CORS_ORIGIN` e requisições sem `Origin`, e expor `X-Request-Id`.
  - **Precedente:** `legacy/api/src/app.js`, linhas 11–28.
  - **Conceito:** —
  - **Aceite:** Só origens configuradas recebem liberação.
  - **Validação:** unit
  - **Teste:** `apps/api/src/cors.spec.ts` (criar):
    1. Dado uma origem permitida quando faz preflight então a resposta a libera.
    2. Dado uma origem desconhecida quando chama então não há cabeçalho de liberação.
  - **Done:** CORS em `app.setup.ts` com as origens de `CORS_ORIGIN` e `X-Request-Id` exposto.
  - **Resultado:** pass — `vitest run src/cors.spec.ts` (4/4). Gate: `pnpm verify` passou.
  - **Achados:** —


## Documentação e fechamento

- [x] **EI-038. Publicar o OpenAPI em `/api/docs`**
  - **Atende:** CA-16 (RF-14)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-036
  - **Problema:** A API nova não tem documentação navegável.
  - **Onde:** `apps/api/src/shared/openapi/` (novo); `apps/api/src/shared/health/` (alterar).
  - **Fix:** Configurar `@nestjs/swagger` com os schemas dos contratos e autenticação Bearer.
  - **Precedente:** `legacy/api/src/docs/setupSwagger.js`.
  - **Conceito:** —
  - **Aceite:** Interface e documento acessíveis sem token.
  - **Validação:** contract
  - **Teste:** `apps/api/src/shared/openapi/openapi.spec.ts` (criar):
    1. Dado a API no ar quando busco `/api/docs-json` então `/health` aparece com o schema.
    2. Dado a API no ar quando busco `/api/docs` então recebo a página.
  - **Done:** `setupOpenApi()` em `/api/docs` com autenticação Bearer e o decorator `@ContractResponse()`, que valida e documenta a resposta.
  - **Resultado:** pass — `vitest run src/shared/openapi/openapi.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —

- [x] **EI-039. Documentar e conferir o fechamento**
  - **Atende:** CA-01, CA-17, CA-18 (RF-01, RNF-03, RF-15, RNF-04, RN-02, RNF-05)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-030, EI-031, EI-037, EI-038
  - **Problema:** Os guias não mencionam a API nova nem as migrations.
  - **Onde:** `README.md`, `AGENTS.md`, `apps/api/README.md`, `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/03-banco-de-dados.md` (alterar).
  - **Fix:** Explicar como rodar a API nova e criar migrations. Conferir a duração do CI e que a produção não mudou.
  - **Precedente:** `README.md`.
  - **Conceito:** —
  - **Aceite:** Guias atualizados e produção intacta.
  - **Validação:** manual
  - **Teste:** Clone limpo, `gh run list` e conferência somente leitura:
    1. Dado um clone limpo quando sigo o README então `/health` responde na porta 3002.
    2. Dado o CI do PR quando termina então levou menos de 10 minutos.
    3. Dado a produção quando confiro então o legado segue no ar e não existe `_prisma_migrations`.
  - **Done:** `README.md`, `AGENTS.md`, `apps/api/README.md` e `docs/00`, `02` e `03` atualizados.
  - **Resultado:** pass — Num clone limpo seguindo o README, `/health` respondeu `{"status":"ok"}` na porta 3002. Os CIs da spec levaram cerca de 1 minuto. O Render segue com o legado no runtime Node e plano Free, e o banco de produção não tem `_prisma_migrations`. Gate: `pnpm verify` passou.
  - **Achados:** A migration das triggers foi renomeada para `20261229140000_add_updated_at_triggers`, porque o horário original estava no futuro e uma migration nova ficaria antes dela. Ela só tinha sido aplicada em bancos locais.

---

## Decisões tomadas
1. **Uma task `pair` por conceito** — cada um dos sete conceitos do design tem uma task própria; o restante é configuração ou repetição.
2. **Infraestrutura de integração antes da baseline** — a EI-026 entra no mesmo PR da EI-027, porque o cliente Prisma só pode ser gerado com o schema pronto.
3. **`/health` e guard no mesmo PR** — evita um intervalo em que a rota de saúde ficaria sem a marcação pública.
4. **Testes HTTP sem banco contam como `unit` ou `contract`** — sobem o Nest em memória e rodam no `pnpm verify`.
5. **Deploys intermediários** — mudanças no lockfile reiniciam o legado no Render, sem alterar o comportamento dele.

## Fora de escopo
- Fallback para o legado, Docker e deploy — spec 004.
- Módulos de negócio, idempotência, outbox e rate limit — Etapas 3 a 6.
- OpenTelemetry, métricas e Sentry — Etapa 8.

## Follow-ups
- —
