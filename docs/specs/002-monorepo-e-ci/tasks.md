# 002 — Tasks: Fundação do monorepo e CI

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Windows), GitHub Actions e produção pessoal
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-010 |
| CA-02 | EI-009, EI-010, EI-011 |
| CA-03 | EI-012, EI-014 |
| CA-04 | EI-012 |
| CA-05 | EI-013, EI-014 |
| CA-06 | EI-014 |
| CA-07 | EI-009, EI-015, EI-016 |
| CA-08 | EI-016 |
| CA-09 | EI-017 |
| CA-10 | EI-018 |
| CA-11 | EI-017 |
| CA-12 | EI-019, EI-020 |
| CA-13 | EI-019 |
| CA-14 | EI-020 |
| CA-15 | EI-022 |
| CA-16 | EI-017, EI-021 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `main` (commit inicial, antes da proteção) | EI-009, EI-010 | |
| `chore/ei-011-import-legacy-apps` | EI-011 | [#1](https://github.com/devRafaCoelho/estoque-inteligente/pull/1) |
| `chore/ei-012-shared-config-and-contracts` | EI-012 | [#2](https://github.com/devRafaCoelho/estoque-inteligente/pull/2) |
| `chore/ei-013-architecture-lint` | EI-013 | [#3](https://github.com/devRafaCoelho/estoque-inteligente/pull/3) |
| `chore/ei-014-verify-script` | EI-014 | [#4](https://github.com/devRafaCoelho/estoque-inteligente/pull/4) |
| `chore/ei-015-local-postgres` | EI-015, EI-016 | [#5](https://github.com/devRafaCoelho/estoque-inteligente/pull/5) |
| `chore/ei-017-ci-workflow` | EI-017 | [#6](https://github.com/devRafaCoelho/estoque-inteligente/pull/6) |
| `chore/ei-018-protect-main` | EI-018 | [#9](https://github.com/devRafaCoelho/estoque-inteligente/pull/9) |
| `chore/ei-019-switch-deploys` | EI-019, EI-020 | [#10](https://github.com/devRafaCoelho/estoque-inteligente/pull/10) |
| `docs/ei-021-monorepo-docs` | EI-021 | [#11](https://github.com/devRafaCoelho/estoque-inteligente/pull/11) |
| `chore/ei-022-archive-legacy-repos` | EI-022 | [#12](https://github.com/devRafaCoelho/estoque-inteligente/pull/12) |

---

## Preparação e repositório

- [x] **EI-009. Preparar Node LTS, pnpm e Docker na máquina**
  - **Atende:** CA-02 (RF-03), CA-07 (RF-08)
  - **Camada:** infra
  - **Modo:** agente (o usuário instala o WSL e o Docker)
  - **Depende de:** —
  - **Problema:** A máquina tem Node 22.14 e não tem pnpm, WSL nem Docker.
  - **Onde:** Máquina local (Windows).
  - **Fix:** Escolher a versão LTS do Node suportada por Render, Vercel e GitHub Actions e atualizar. Instalar o pnpm. O usuário instala o WSL 2 e o Docker Desktop e reinicia o Windows.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** `node -v` na LTS escolhida, `pnpm -v` e `docker compose version` respondem.
  - **Validação:** manual
  - **Teste:** Comandos no terminal:
    1. Dado o Docker em execução quando rodo `docker run --rm hello-world` então o container roda.
  - **Done:** Node 26.15.1 (LTS ativa, suportada por Render, Vercel e GitHub Actions) instalado na pasta do nvm-windows, com checksum conferido, e ativado; pnpm 12.31.0 instalado com `npm install -g`. A pedido do usuário, o agente instalou o WSL 3.0.5 (`wsl --install --no-distribution`) e o Docker Desktop 4.103.0 (por usuário, backend WSL 2).
  - **Resultado:** pass — `node -v` = `v26.15.1`, `pnpm -v` = `12.31.0`, `docker compose version` = `v5.8.1` e `docker run --rm hello-world` respondeu "Hello from Docker!". Gate: `pnpm verify`, typecheck e lint ainda não existem; no Node 26.15.1, os 19 testes legados sem servidor e o build do web passaram.
  - **Achados:** o nvm-windows 1.1.12 instalado só funciona em terminal interativo e a troca de versão pede administrador. O Node 26 não traz o corepack. A Vercel escolhe a versão do pnpm pelo lockfile; conferir na EI-020 como fixar o pnpm 12. No Render, a variável `NODE_VERSION`, se existir, tem precedência sobre o `.nvmrc`; conferir na EI-019.

- [x] **EI-010. Criar o monorepo público com o esqueleto do workspace**
  - **Atende:** CA-01 (RF-01, RNF-02), CA-02 (RF-02)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-009
  - **Problema:** `docs/` e `.cursor/` não são versionados e não existe workspace pnpm.
  - **Onde:** `.gitignore`, `.gitattributes`, `.nvmrc`, `package.json`, `pnpm-workspace.yaml`, `apps/api/README.md`, `infra/README.md` (novos).
  - **Fix:** Revisar `docs/` em busca de segredos e dados pessoais. Ignorar `.env*` (menos `.env.example`), `node_modules/`, `dist/`, `tmp/`, `logs/`, `uploads/`, `.vscode/` e as três pastas `estoque-inteligente-*`. Fixar Node e pnpm. `git init -b main`, commit inicial e `gh repo create devRafaCoelho/estoque-inteligente --public`.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Repositório público com a `main` publicada e nenhum arquivo proibido.
  - **Validação:** manual
  - **Teste:** `git ls-files` e `gh repo view`:
    1. Dado o commit inicial quando filtro `git ls-files` então não aparecem `.env`, `tmp/`, `uploads/` nem `estoque-inteligente-*`.
    2. Dado o repositório quando consulto a visibilidade então é `PUBLIC`.
  - **Done:** commit inicial `chore(repo): create monorepo skeleton [EI-010]` na `main` de [devRafaCoelho/estoque-inteligente](https://github.com/devRafaCoelho/estoque-inteligente). Workspace com `apps/*`, `packages/*` e `legacy/*`; Node 26 em `.nvmrc` e `engines` (`26.x`); pnpm 12.31.0 em `packageManager`; fim de linha LF em `.gitattributes`.
  - **Resultado:** pass — `git ls-files` com 66 arquivos, incluindo `docs/`, `.cursor/` e `AGENTS.md` e nenhum arquivo proibido; `gh repo view` = `PUBLIC`. Gate: ainda não há scripts de typecheck, lint ou teste na raiz; `pnpm install` funcionou numa cópia temporária.
  - **Achados:** nenhum segredo encontrado em `docs/` e `.cursor/`, inclusive na comparação com os valores dos `.env` locais. Com confirmação do usuário, foram removidos o caminho local do material de estudo (agora em `.study-material.local`, fora do git), o id do projeto e o usuário do banco no Neon e o nome de outro serviço no Render. O `.nvmrc` fixa só a versão major, para acompanhar as correções que Vercel e Render aplicam. O `pnpm-lock.yaml` fica para a EI-011.

- [x] **EI-011. Mover a API e o web legados para o workspace**
  - **Atende:** CA-02 (RF-02, RF-03, RN-01)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-010
  - **Problema:** API e web ainda estão em repositórios separados, com lockfiles do npm.
  - **Onde:** `apps/web/`, `legacy/api/`, `pnpm-lock.yaml` (novos); `package.json` da raiz (alterar).
  - **Fix:** Copiar os arquivos de `git ls-files` de cada repositório. Renomear os pacotes para `@estoque/web` e `@estoque/legacy-api`. Gerar o lockfile com `pnpm import` e remover os `package-lock.json`. Adicionar `dev` (`pnpm -r --parallel dev`) e `build` na raiz. Copiar os `.env` locais fora do git.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Instalação limpa funciona e o app local roda a partir do monorepo, sem mudança no código-fonte legado.
  - **Validação:** browser
  - **Teste:** Clone limpo + roteiro no browser:
    1. Dado um clone limpo quando rodo `pnpm install --frozen-lockfile` e `pnpm build` então ambos passam.
    2. Dado `pnpm dev` quando abro `localhost:5173` e entro com um usuário de teste no Neon `dev` então o painel carrega.
    3. Dado o código copiado quando comparo `src/` com o original então não há diferenças.
  - **Done:** arquivos versionados copiados para `apps/web` (`@estoque/web`) e `legacy/api` (`@estoque/legacy-api`); `pnpm-lock.yaml` gerado com `pnpm import`; scripts `dev` e `build` na raiz; `.env` locais copiados fora do git.
  - **Resultado:** pass — num clone limpo, `pnpm install --frozen-lockfile` e `pnpm build` passaram; com `pnpm dev`, o login de um usuário de teste no Neon `dev` abriu o painel em `localhost:5173` (usuário removido em seguida); `src/` idêntico ao original nos dois pacotes. Gate: `pnpm verify`, typecheck e lint ainda não existem; os 19 testes legados sem servidor passaram.
  - **Achados:**
    - O `pnpm import` na raiz não lê os `package-lock.json` dos pacotes. Eles foram unidos num lockfile temporário na raiz, e todas as versões originais foram preservadas.
    - `workbox-core`, `workbox-precaching` e `workbox-window` eram usadas pelo web sem estar declaradas; entraram em `devDependencies` na mesma versão (7.4.1).
    - `allowBuilds` em `pnpm-workspace.yaml` libera o build do `esbuild` e bloqueia o do `@scarf/scarf` (telemetria).
    - `apps/web/scripts/generate-pwa-icons.mjs` usa `sharp`, que já não era declarado no repositório original.

## Qualidade e contratos

- [x] **EI-012. Criar a configuração compartilhada e o pacote de contratos**
  - **Atende:** CA-03 (RF-04), CA-04 (RF-05)
  - **Camada:** contracts
  - **Modo:** agente
  - **Depende de:** EI-011
  - **Problema:** Não há base de TypeScript, lint e formatação nem pacote de contratos.
  - **Onde:** `packages/config/` e `packages/contracts/` (novos); configurações de ESLint e Prettier na raiz.
  - **Fix:** Criar `@estoque/config` (tsconfig `strict`, ESLint flat config, Prettier) e `@estoque/contracts` com `src/health.ts` (`HealthResponseSchema`, `HealthResponse`), build em `dist/` e scripts `typecheck`, `lint` e `test`. Excluir o legado do ESLint e do Prettier.
  - **Precedente:** `.cursor/rules/contratos.mdc`; resposta em `legacy/api/src/app.js` (`/health`).
  - **Conceito:** —
  - **Aceite:** Typecheck, lint, formatação, build e testes do pacote passam.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/health.spec.ts` (criar) + cenários:
    1. Dado `{ status: "ok" }` quando valido então o schema aceita.
    2. Dado `{ status: "down" }` ou `{}` quando valido então o schema rejeita.
  - **Done:** `@estoque/config` com `tsconfig.base.json` (`strict`), ESLint e Prettier; `@estoque/contracts` com `HealthResponseSchema` e `HealthResponse`, gerando ESM e declarações em `dist/`; `eslint.config.js`, `prettier.config.js` e `.prettierignore` na raiz, excluindo o legado.
  - **Resultado:** pass — `pnpm -r typecheck`, `pnpm -r lint`, `pnpm exec eslint .`, `pnpm exec prettier --check .`, `pnpm -r test` (4/4 em `health.spec.ts`) e `pnpm build`. Erros temporários de tipo, lint e formatação fizeram cada checagem falhar. Gate: `pnpm verify` e o lint de arquitetura ainda não existem.
  - **Achados:**
    - TypeScript ficou na 6.0 porque o typescript-eslint ainda não aceita a 7. O typescript-eslint ficou na 8.77 para respeitar a idade mínima de versões do pnpm.
    - A saída é ESM: o Nest 12 já é ESM, e o Node 26 também carrega ESM por `require`. O pacote foi consumido com sucesso pelo Node e pelo Vite.
    - O Prettier também ignora `docs/`, `.cursor/` e `AGENTS.md`, para não reformatar a documentação.
    - Quem consumir `@estoque/contracts` precisa que `dist/` exista; considerar isso ao montar `pnpm verify` na EI-014.
    - O `nestjs-zod`, citado em `docs/02-arquitetura.md`, declara suporte só até o Nest 11; reavaliar na Etapa 2.

- [x] **EI-013. Escrever as regras do lint de arquitetura**
  - **Atende:** CA-05 (RF-06)
  - **Camada:** infra
  - **Modo:** pair
  - **Depende de:** EI-012
  - **Problema:** As fronteiras entre pacotes e camadas existem só na documentação.
  - **Onde:** `.dependency-cruiser.cjs` (novo); `tools/arch-fixtures/` e `tools/arch-rules.test.mjs` (novos, preparados pelo agente).
  - **Fix:** O usuário escreve as regras da tabela "Lint de arquitetura" do design. O agente prepara antes as árvores de exemplo e o teste que roda o dependency-cruiser sobre elas.
  - **Precedente:** —
  - **Conceito:** Monolito modular e fronteiras — `04-arquitetura.md` §7
  - **Aceite:** Cada regra acusa o exemplo inválido e aceita o válido; o repositório real passa.
  - **Validação:** unit
  - **Teste:** `tools/arch-rules.test.mjs` (criar) + cenários:
    1. Dado `contracts` importando `apps/web` quando o lint roda então acusa `contracts-independent`.
    2. Dado `domain/` importando `adapters/` então acusa `domain-pure`.
    3. Dado um módulo importando o repositório de outro então acusa `no-cross-module`.
    4. Dado a árvore válida então não há violações.
  - **Done:** sete regras em `.dependency-cruiser.cjs`, todas com severidade `error`; árvores de exemplo em `tools/arch-fixtures/` e teste em `tools/arch-rules.test.mjs`.
  - **Resultado:** pass — `node --test tools/arch-rules.test.mjs` (28/28); `depcruise apps packages legacy` sem violações. Gate: `pnpm verify` ainda não existe; typecheck, lint, formatação e testes passaram.
  - **Achados:**
    - Arquivos `*.spec.ts` ficam fora de `domain-pure` e `application-isolated`, para poderem importar o Vitest.
    - `application-isolated` aceita qualquer import de `application/` do próprio módulo, inclusive entre casos de uso. Portas transversais previstas em `shared/` (outbox, rate limit) vão exigir uma exceção ou uma porta no módulo; decidir na Etapa 4.
    - `no-cross-module` reconhece repositórios pelo sufixo `.repository.ts`.
    - `no-circular` ignora `legacy/` e vale para `apps/web`, que hoje não tem ciclos.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente escreveu as regras.

- [x] **EI-014. Reunir as checagens em `pnpm verify`**
  - **Atende:** CA-03, CA-05, CA-06 (RF-07, RN-01, RN-03)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-013
  - **Problema:** Os testes legados rodam um a um, alguns nem têm script, e falta um comando único de verificação.
  - **Onde:** `tools/run-legacy-tests.mjs` (novo); `package.json` da raiz, de `apps/web` e de `legacy/api` (alterar).
  - **Fix:** Criar um executor que roda cada `tests/*.test.mjs` em processo separado, com ambiente fictício e sem ler o `.env`, e falha se algum falhar. Excluir `apiFlow.test.mjs`, que vira `test:e2e`. Adicionar os scripts da raiz listados no design.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** `pnpm verify` passa e executa 15 testes da API e 4 do web.
  - **Validação:** manual
  - **Teste:** `pnpm verify`:
    1. Dado o repositório limpo quando rodo `pnpm verify` então termina com 0.
    2. Dado um erro de tipo temporário em `contracts` então termina com erro (desfazer em seguida).
  - **Done:** `tools/run-legacy-tests.mjs`; script `test` nos dois pacotes legados e `test:e2e` na API; `typecheck`, `lint`, `format:check`, `lint:arch`, `test` e `verify` na raiz.
  - **Resultado:** pass — `pnpm verify` terminou com 0, executando 15 testes da API, 4 do web, 4 de `contracts` e 28 das regras de arquitetura. Erros temporários de tipo, lint e formatação e um teste legado falhando terminaram com erro.
  - **Achados:**
    - Os testes legados rodam numa pasta temporária vazia e sem herdar variáveis da aplicação, porque o `dotenv.config()` não respeita `DOTENV_CONFIG_PATH`.
    - `pnpm typecheck` compila `@estoque/contracts` antes, para que `dist/` exista quando houver consumidores.
    - `test:api` virou `test:e2e`; a menção em `legacy/api/README.md` foi atualizada. `db:setup` entra na EI-016.

## Banco local

- [x] **EI-015. Subir o Postgres local com Docker Compose**
  - **Atende:** CA-07 (RF-08)
  - **Camada:** infra
  - **Modo:** pair
  - **Depende de:** EI-011
  - **Problema:** O desenvolvimento local depende do Neon.
  - **Onde:** `docker-compose.yml` (novo).
  - **Fix:** O usuário escreve o serviço `postgres:17` com volume nomeado, `healthcheck` e porta configurável publicada só em `127.0.0.1`.
  - **Precedente:** —
  - **Conceito:** Docker Compose — `05-docker-kubernetes.md` §4
  - **Aceite:** O container fica `healthy` e os dados sobrevivem a `docker compose down`.
  - **Validação:** manual
  - **Teste:** Roteiro no terminal:
    1. Dado `docker compose up -d --wait` quando consulto `docker compose ps` então o serviço está `healthy`.
    2. Dado uma tabela criada quando derrubo e subo de novo então ela continua lá.
  - **Done:** `docker-compose.yml` com `postgres:17`, volume `postgres-data`, `healthcheck` e porta publicada em `127.0.0.1` (padrão 5433, configurável por `POSTGRES_PORT`).
  - **Resultado:** pass — serviço `healthy` após `docker compose up -d --wait`; uma tabela de teste sobreviveu a `docker compose down` e nova subida. Gate: `pnpm verify` passou.
  - **Achados:** a porta padrão é 5433 para não conflitar com o PostgreSQL instalado na máquina.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-016. Criar o script de carga do schema local**
  - **Atende:** CA-07 (RF-08), CA-08 (RN-03)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-015
  - **Problema:** O banco local nasce vazio e o `psql` não é garantido na máquina.
  - **Onde:** `tools/db-setup.mjs` (novo); `package.json` da raiz e `legacy/api/.env.example` (alterar).
  - **Fix:** Com `pg`, recusar host que não seja `localhost` ou `127.0.0.1` antes de conectar, aplicar `legacy/api/database.sql` numa transação e sair sem erro se o schema já existir. Apontar o `.env` local da API para o container.
  - **Precedente:** `legacy/api/src/bootstrap/ensureSchemaMigrations.js`.
  - **Conceito:** —
  - **Aceite:** 27 tabelas e as duas extensões no banco local; a API local sobe contra ele.
  - **Validação:** unit
  - **Teste:** `tools/db-setup.test.mjs` (criar) + conferência manual:
    1. Dado uma URL do Neon quando valido o host então o script recusa.
    2. Dado um volume vazio quando rodo `pnpm db:setup` duas vezes então há 27 tabelas, `pgcrypto` e `pg_trgm`.
  - **Done:** `tools/db-setup.mjs` e `pnpm db:setup`; `legacy/api/.env.example` e o `.env` local apontando para o container.
  - **Resultado:** pass — `node --test tools/db-setup.test.mjs` (7/7); duas execuções de `pnpm db:setup` num volume vazio resultaram em 27 tabelas, `pgcrypto` e `pg_trgm`; a API subiu contra o container e respondeu `401` a um login inexistente. Gate: `pnpm verify` passou.
  - **Achados:** o script também recusa `host` e `hostaddr` na query da URL, que o `pg` usaria no lugar do host. `DATABASE_URL` no ambiente tem precedência sobre o `.env`.

## CI e proteção da main

- [x] **EI-017. Criar o workflow de CI no GitHub Actions**
  - **Atende:** CA-09 (RF-09, RNF-03, RNF-04), CA-11 (RF-11), CA-16 (RNF-05)
  - **Camada:** infra
  - **Modo:** pair
  - **Depende de:** EI-014, EI-016
  - **Problema:** Nenhuma verificação roda antes do merge.
  - **Onde:** `.github/workflows/ci.yml` (novo); `commitlint.config.mjs` e `tools/run-e2e.mjs` (novos, preparados pelo agente).
  - **Fix:** O usuário escreve o workflow com os jobs `verify`, `e2e` e `commits`. Antes, o agente roda `test:e2e` localmente e prepara o script que sobe a API, espera o banco e executa o teste.
  - **Precedente:** —
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Os três jobs passam no PR em até 10 minutos, sem segredos e com `permissions: contents: read`.
  - **Validação:** manual
  - **Teste:** Execução do CI no próprio PR:
    1. Dado o PR aberto quando o CI roda então os jobs passam.
    2. Dado um commit temporário fora do padrão então o job `commits` falha (remover o commit em seguida).
  - **Done:** `.github/workflows/ci.yml` com os jobs `verify`, `e2e` e `commits`; `commitlint.config.mjs`; `tools/run-e2e.mjs` exposto como `pnpm test:e2e` na raiz.
  - **Resultado:** pass — os três jobs passaram no PR #6 em menos de 1 minuto, sem segredos e com `permissions: contents: read`; num PR descartável (#7) com commit fora do padrão, o job `commits` falhou. Localmente, `pnpm verify` e `pnpm test:e2e` (25/25) passaram.
  - **Achados:**
    - O teste do commit inválido foi feito num PR descartável, para não reescrever o histórico da branch.
    - `run-e2e.mjs` cria e apaga um banco próprio e ignora o `.env` local, então também pode rodar na máquina sem sujar os dados de desenvolvimento.
    - Em push na `main`, o job `commits` é pulado.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-018. Proteger a `main` e validar o fluxo de PR**
  - **Atende:** CA-10 (RF-10)
  - **Camada:** infra
  - **Modo:** pair
  - **Depende de:** EI-017
  - **Problema:** Ainda é possível publicar na `main` sem passar pelo CI.
  - **Onde:** Configurações do repositório no GitHub (Rulesets e General).
  - **Fix:** O usuário cria o ruleset (PR obrigatório, 0 aprovações, checks obrigatórios, sem force push nem exclusão) e liga a exclusão automática de branches. O job `commits` precisa reportar resultado em todo PR.
  - **Precedente:** —
  - **Conceito:** Branches curtas e integração contínua — trunkbaseddevelopment.com
  - **Aceite:** PR vermelho fica bloqueado e PR verde entra sem aprovação.
  - **Validação:** manual
  - **Teste:** PR descartável + `gh pr view --json mergeStateStatus`:
    1. Dado um PR com teste quebrado quando tento o merge então o estado é `BLOCKED`.
    2. Dado o PR desta task com CI verde quando faço o merge então ele entra e a branch remota some.
  - **Done:** ruleset `protect-main`: PR obrigatório, 0 aprovações, checks `verify`, `e2e` e `commits` obrigatórios, sem force push, sem exclusão e sem exceções. Exclusão automática de branches ligada e apenas merge commit permitido.
  - **Resultado:** pass — o PR descartável #8, com um teste quebrado, ficou `BLOCKED` e o merge foi recusado. O merge deste PR sem aprovação e a remoção da branch remota são conferidos logo após o merge. Gate: `pnpm verify` no CI.
  - **Achados:** configuração feita pela API do GitHub (`gh api`).
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a configuração.

## Deploy

- [x] **EI-019. Ligar o Render ao monorepo**
  - **Atende:** CA-12, CA-13 (RF-12, RN-02, RNF-01, RNF-06)
  - **Camada:** infra
  - **Modo:** agente (painel no browser; usuário faz login)
  - **Depende de:** EI-018
  - **Problema:** A API de produção ainda é publicada pelo repositório antigo.
  - **Onde:** Painel do serviço `estoque-inteligente-service-api` no Render.
  - **Fix:** Anotar os comandos atuais para reversão. Com a `main` verde, trocar a origem para o monorepo, instalar só `@estoque/legacy-api`, iniciar em `legacy/api`, ativar "After CI Checks Pass" e o build filter. Não alterar variáveis. Registrar os novos comandos em `legacy/api/README.md`, para que o merge deste PR dispare um deploy.
  - **Precedente:** EI-005 da spec 001.
  - **Conceito:** —
  - **Aceite:** Deploy a partir do monorepo no ar, na mesma URL e no plano Free.
  - **Validação:** manual
  - **Teste:** Painel do Render + HTTP:
    1. Dado o deploy concluído quando chamo `/health` então responde `ok`, e login inexistente responde `401`.
    2. Dado o merge deste PR então o deploy começa depois do fim do CI.
  - **Done:** origem do serviço trocada para o monorepo (`main`), sem Root Directory. Build: `npx --yes pnpm@12.31.0 install --frozen-lockfile --prod --filter @estoque/legacy-api`. Start: `cd legacy/api && node src/index.js`. Auto-deploy em "After CI Checks Pass" e build filter para `legacy/api/**` e `pnpm-lock.yaml`. Variáveis mantidas. Configuração registrada em `legacy/api/README.md`.
  - **Resultado:** pass — deploy a partir do monorepo concluído em 26 s, na mesma URL e no plano Free; `/health` → `200 {"status":"ok"}`; login inexistente → `401`. Após o merge do PR #10 (11:05:11), o Render esperou: o CI terminou às 11:06:10 e o auto-deploy começou às 11:06:12. Gate: `pnpm verify` no CI.
  - **Achados:**
    - Configuração anterior, para reversão: origem `devRafaCoelho/estoque-inteligente-service-api`, branch `main`, sem Root Directory, build `npm install`, start `node src/index.js`, auto-deploy "On Commit" e sem build filter.
    - O Render usou o Node 26.15.1 a partir do `.nvmrc`; não havia `NODE_VERSION` no serviço.

- [x] **EI-020. Ligar a Vercel ao monorepo e isolar o preview**
  - **Atende:** CA-12, CA-14 (RF-12, RN-02, RNF-01)
  - **Camada:** infra
  - **Modo:** agente (painel no browser; usuário faz login)
  - **Depende de:** EI-019
  - **Problema:** O web de produção ainda é publicado pelo repositório antigo.
  - **Onde:** Painel do projeto `estoque-inteligente-client` na Vercel.
  - **Fix:** Reconectar o git ao monorepo, definir Root Directory `apps/web`, restringir `VITE_API_BASE_URL` a Production e publicar. Manter o CORS atual.
  - **Precedente:** EI-006 da spec 001.
  - **Conceito:** —
  - **Aceite:** O app funciona na URL de sempre e o preview não chama a API de produção.
  - **Validação:** browser
  - **Teste:** Roteiro no browser:
    1. Dado o app em produção quando o usuário faz login então o painel mostra os dados existentes.
    2. Dado o preview de um PR quando tento entrar então nenhuma requisição vai para o Render.
  - **Done:** git do projeto reconectado ao monorepo; Root Directory `apps/web` com acesso a arquivos fora dele; `vercel.json` mantido; Node `26.x`; instalação e build com pnpm 12.31.0; `VITE_API_BASE_URL` restrita a Production; CORS mantido. Configuração registrada em `apps/web/README.md`.
  - **Resultado:** pass — produção publicada a partir da `main` do monorepo, na mesma URL e no plano Hobby. Login com uma conta temporária abriu o painel, com todas as chamadas à API em `200`; a conta foi removida em seguida e os dados existentes (1 conta, 21 produtos, 3 entradas) continuam no banco. No preview, a tentativa de login foi para a própria origem (`405`) e nenhuma requisição foi ao Render. Gate: `pnpm verify` no CI.
  - **Achados:**
    - Sem as credenciais da conta real, o login foi validado com uma conta temporária; a preservação dos dados existentes foi conferida por contagem no banco.
    - O CORS recusa a origem do preview.
    - A Vercel já reconhece o pnpm 12 pelo `packageManager`; os comandos fixados garantem a mesma versão usada no CI.

## Encerramento

- [x] **EI-021. Documentar o monorepo e atualizar os caminhos**
  - **Atende:** CA-16 (RF-14, RNF-05)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-020
  - **Problema:** Falta um guia na raiz e os docs citam as pastas antigas.
  - **Onde:** `README.md` (novo); `AGENTS.md`, `docs/0*.md`, `.cursor/rules/legado.mdc` e os READMEs legados (alterar).
  - **Fix:** Escrever o guia de preparação, execução, verificação e fluxo de PR. Trocar os caminhos antigos pelos novos.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Seguindo o README num clone limpo, o app sobe localmente.
  - **Validação:** manual
  - **Teste:** Clone limpo no Windows:
    1. Dado um clone limpo quando sigo o README então `pnpm dev` e `pnpm verify` funcionam.
  - **Done:** `README.md` criado na raiz com preparação, execução, scripts e fluxo de PR. Caminhos e comandos atualizados em `AGENTS.md`, `docs/00`, `02`, `03` e `04`, `.cursor/rules/legado.mdc` e nos READMEs de `legacy/api` e `apps/web`.
  - **Resultado:** pass — num clone limpo no Windows, seguindo o README, `pnpm db:setup` aplicou o schema, `pnpm dev` subiu API e web (`/health`, página e proxy `/api` em `200`) e `pnpm verify` passou.
  - **Achados:**
    - O `EMAIL_FROM` de `legacy/api/.env.example` usava o domínio `.local`, recusado pela validação da própria API, e impedia a subida num clone limpo. Trocado por `noreply@example.com`.
    - O clone de teste usou um projeto do Compose separado, para validar a primeira carga sem tocar nos dados locais.
    - A regra `legado.mdc` vale para o JavaScript de `apps/web`; `web.mdc` continua cobrindo a pasta inteira.

- [x] **EI-022. Arquivar os repositórios antigos**
  - **Atende:** CA-15 (RF-13, RNF-06)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-021
  - **Problema:** Dois repositórios ativos para o mesmo código geram confusão.
  - **Onde:** `devRafaCoelho/estoque-inteligente-service-api` e `devRafaCoelho/estoque-inteligente-client`.
  - **Fix:** Confirmar com o usuário, arquivar com `gh repo archive` e combinar o destino das pastas locais antigas. A landing page não é tocada.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Os dois repositórios aparecem como arquivados e a produção segue no ar.
  - **Validação:** manual
  - **Teste:** `gh repo view --json isArchived`:
    1. Dado cada repositório antigo quando consulto então `isArchived` é `true`.
  - **Done:** repositórios `estoque-inteligente-service-api` e `estoque-inteligente-client` arquivados no GitHub com `gh repo archive`, com autorização prévia do usuário. As pastas locais antigas foram mantidas, ignoradas pelo git. A landing page não foi tocada.
  - **Resultado:** pass — `gh repo view --json isArchived` → `true` nos dois repositórios; `/health` da API e o web em produção respondem `200`. Gate: `pnpm verify` no CI.
  - **Achados:** as cópias locais estavam limpas e sem commits pendentes. Foram preservadas porque o design exige confirmação específica para removê-las.

---

## Decisões tomadas
1. **Commit inicial direto na `main`** — exceção única, porque ainda não existe base para um PR. O registro da EI-009 e da EI-010 entra nesse commit.
2. **`pair` nos quatro conceitos do design** — regras de arquitetura, Docker Compose, workflow de CI e proteção da `main`. O restante é configuração mecânica.
3. **Gate antes da EI-014** — até `pnpm verify` existir, valem os scripts disponíveis, conforme a skill `executar-feature`.
4. **Tasks de painel também têm PR** — EI-018 a EI-020 e EI-022 mudam configuração externa; o PR leva o registro no card.
5. **Cenários conferidos no merge** — o cenário 2 da EI-018 e o da EI-019 só se confirmam depois do merge do próprio PR. Se falharem, abrir um PR de correção antes de seguir.

## Fora de escopo
- Nest, Prisma e Dockerfile — Etapa 2.
- Conversão do web para TypeScript — Etapa 7.
- Landing page, AWS, e-mail e ping em `/health`.

## Follow-ups
- [x] **`nestjs-zod` na Etapa 2** — reavaliar a escolha, porque a biblioteca declara suporte só até o Nest 11 (EI-012). Resolvido pelo [ADR-0019](../../adr/0019-validacao-zod-nativa-do-nest.md).
- [x] **Portas transversais** — decidir na Etapa 4 como `application-isolated` trata portas em `shared/` (EI-013). Resolvido: a regra continua estrita; cada módulo declara a própria porta e um adapter chama `shared/` (specs 008 e 011).
- [x] **Pastas locais antigas** — `estoque-inteligente-service-api/` e `estoque-inteligente-client/` continuam no workspace, ignoradas; remover quando o usuário quiser (EI-022). Removidas em 2026-12-29 com autorização do usuário; os repositórios seguem arquivados no GitHub.
