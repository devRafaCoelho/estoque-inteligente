# 002 — Fundação do monorepo e CI

**Status:** concluída (login do CA-12 validado com conta temporária; ver EI-020)
**Contexto (módulo):** plataforma
**Etapa:** [1](../../05-roadmap.md#etapa-1--fundação-do-monorepo)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0003](../../adr/0003-monorepo-com-contratos-compartilhados.md), [ADR-0004](../../adr/0004-api-nestjs-monolito-modular.md), [ADR-0008](../../adr/0008-postgres-neon-prisma-migrations.md), [ADR-0011](../../adr/0011-hospedagem-custo-zero-uso-pessoal.md), [ADR-0015](../../adr/0015-idioma-codigo-ingles-docs-portugues.md), [ADR-0017](../../adr/0017-branches-curtas-pr-ci-obrigatorio.md)

## Problema
API e web vivem em repositórios separados, a documentação e as regras do agente não são versionadas, e cada push na `main` vai para produção sem nenhuma verificação automática. A reestruturação precisa de uma base única, com qualidade conferida antes de cada merge.

## Objetivo
Um único repositório com API, web, contratos e documentação, em que um comando verifica tudo, o CI barra mudanças quebradas e o app em produção continua igual para quem usa.

## Requisitos funcionais
- **RF-01** — A raiz do workspace vira o monorepo público `estoque-inteligente` no GitHub, com `docs/`, `.cursor/` e `AGENTS.md` versionados.
- **RF-02** — O workspace pnpm contém `apps/web` (client legado), `legacy/api` (API legada), `packages/contracts` e `packages/config`. `apps/api` e `infra/` ficam reservadas e vazias.
- **RF-03** — `pnpm install` na raiz instala tudo a partir de um único lockfile, e `pnpm dev` sobe a API legada e o web juntos.
- **RF-04** — `packages/config` fornece TypeScript `strict`, ESLint e Prettier compartilhados para o código novo.
- **RF-05** — `packages/contracts` expõe o primeiro schema Zod com o tipo inferido e um teste em Vitest.
- **RF-06** — O lint de arquitetura (dependency-cruiser) impede dependências proibidas entre pacotes e já traz as regras de camadas da futura API.
- **RF-07** — `pnpm verify` roda typecheck, lint, checagem de formatação, lint de arquitetura e testes, e falha se qualquer um falhar.
- **RF-08** — `docker compose up` sobe um Postgres 17 local, e um script carrega o schema atual.
- **RF-09** — O GitHub Actions roda `pnpm verify` e o build em todo PR e em todo push na `main`.
- **RF-10** — A `main` só aceita mudanças por PR com CI verde, sem exigir aprovação de outra pessoa; a branch é apagada depois do merge.
- **RF-11** — Commits seguem Conventional Commits, em inglês, e o CI confere o padrão nos PRs.
- **RF-12** — Render e Vercel passam a publicar a partir do monorepo, mantendo as URLs atuais. O Render só publica depois que o CI passa.
- **RF-13** — Os repositórios antigos da API e do web são arquivados no GitHub depois que a produção for validada.
- **RF-14** — Um `README.md` na raiz explica como preparar a máquina e rodar o projeto; `AGENTS.md` e `docs/` passam a citar os novos caminhos.

## Regras de negócio
- **RN-01** — O comportamento do app não muda: o código legado é movido sem refatoração nem conversão para TypeScript.
- **RN-02** — O banco de produção não é alterado por esta spec.
- **RN-03** — Nenhum teste automatizado nem o script de carga do schema acessa o Neon.

## Requisitos não funcionais
- **RNF-01** — Custo mensal adicional = R$ 0.
- **RNF-02** — Nenhum segredo, `.env`, prévia de e-mail ou imagem de cupom entra no repositório.
- **RNF-03** — O CI não usa segredos e tem permissão apenas de leitura no repositório.
- **RNF-04** — O CI completo termina em até 10 minutos.
- **RNF-05** — Os scripts da raiz funcionam no Windows e no Linux.
- **RNF-06** — A troca de origem dos deploys pode ser desfeita voltando aos repositórios antigos, até eles serem arquivados.

## Critérios de aceite
- **CA-01** (RF-01, RNF-02) — **Dado** o monorepo publicado **quando** listo os arquivos versionados **então** `docs/`, `.cursor/` e `AGENTS.md` estão presentes, e não há `.env`, `node_modules`, `tmp/`, `uploads/` nem a pasta da landing page.
- **CA-02** (RF-02, RF-03, RN-01) — **Dado** um clone limpo **quando** rodo `pnpm install --frozen-lockfile` e `pnpm dev` **então** a instalação funciona e o web em `localhost:5173` conversa com a API em `localhost:3001`.
- **CA-03** (RF-04, RF-05, RF-07) — **Dado** um erro de tipo, de lint ou de formatação em `packages/contracts` **quando** rodo `pnpm verify` **então** o comando termina com erro.
- **CA-04** (RF-05) — **Dado** o schema inicial **quando** os testes rodam **então** uma resposta válida de `/health` é aceita e uma inválida é rejeitada.
- **CA-05** (RF-06, RF-07) — **Dado** um import proibido (por exemplo, `packages/contracts` importando `apps/web`, ou `domain/` importando `adapters/` numa estrutura de exemplo) **quando** o lint de arquitetura roda **então** ele aponta a regra violada.
- **CA-06** (RF-07, RN-01) — **Dado** o código legado movido **quando** rodo `pnpm verify` **então** os testes legados que não dependem de servidor são executados e passam.
- **CA-07** (RF-08) — **Dado** um volume vazio **quando** subo o Postgres e rodo o script de carga **então** o banco local tem as 27 tabelas e as extensões `pgcrypto` e `pg_trgm`.
- **CA-08** (RF-08, RN-03) — **Dado** uma URL de banco que não é local **quando** rodo o script de carga **então** ele recusa sem conectar.
- **CA-09** (RF-09, RNF-03, RNF-04) — **Dado** um PR aberto **quando** o CI roda **então** `pnpm verify`, o build e o teste de fluxo da API contra o Postgres em container passam em até 10 minutos, sem segredos configurados.
- **CA-10** (RF-10) — **Dado** um PR com CI falhando **quando** tento fazer o merge **então** o GitHub bloqueia; com o CI verde, o merge é liberado sem aprovação e a branch é apagada.
- **CA-11** (RF-11) — **Dado** um PR com commit fora do padrão Conventional Commits **quando** o CI roda **então** a checagem falha indicando o commit.
- **CA-12** (RF-12, RN-02, RNF-01) — **Dado** os deploys ligados ao monorepo **quando** abro o app na URL de sempre **então** login e painel funcionam com os dados existentes, e Render e Vercel continuam nos planos gratuitos.
- **CA-13** (RF-12) — **Dado** um merge na `main` que altera a API **quando** o CI ainda está rodando **então** o Render espera o resultado antes de iniciar o deploy.
- **CA-14** (RF-12, RN-02) — **Dado** o preview de um PR na Vercel **quando** ele é aberto **então** nenhuma chamada chega à API de produção.
- **CA-15** (RF-13, RNF-06) — **Dado** a produção validada **quando** consulto os repositórios antigos **então** eles estão arquivados, com o histórico preservado.
- **CA-16** (RF-14, RNF-05) — **Dado** o `README.md` **quando** sigo os passos no Windows **então** chego ao app rodando localmente, e os mesmos scripts passam no CI em Linux.

## Fora de escopo
- Criar a aplicação Nest, o Prisma e o Dockerfile da API — Etapa 2.
- Converter o web para TypeScript ou reorganizar suas pastas — Etapa 7.
- Aplicar ESLint e Prettier ao código legado — exigiria reformatar milhares de linhas que serão substituídas.
- Trazer o histórico git antigo para o monorepo — fica nos repositórios arquivados (ADR-0003).
- Landing page — continua no repositório próprio.
- Infra AWS e conta AWS — Etapa 9.
- E-mail e ping em `/health` — follow-ups da spec 001.

## Perguntas em aberto
- — (resolvida em 2026-12-29: o monorepo será público)
