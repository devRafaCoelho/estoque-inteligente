# 003 — Esqueleto da API Nest e migrations

**Status:** em execução
**Contexto (módulo):** plataforma
**Etapa:** [2](../../05-roadmap.md#etapa-2--api-nest-esqueleto-transversais-e-strangler-fig)
**ADRs relacionados:** [ADR-0003](../../adr/0003-monorepo-com-contratos-compartilhados.md), [ADR-0004](../../adr/0004-api-nestjs-monolito-modular.md), [ADR-0008](../../adr/0008-postgres-neon-prisma-migrations.md), [ADR-0013](../../adr/0013-observabilidade.md), [ADR-0015](../../adr/0015-idioma-codigo-ingles-docs-portugues.md), [ADR-0017](../../adr/0017-branches-curtas-pr-ci-obrigatorio.md), [ADR-0019](../../adr/0019-validacao-zod-nativa-do-nest.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md)

## Problema
A pasta `apps/api` está vazia e o schema do banco vive num único `database.sql`, sem histórico. Antes de migrar qualquer módulo, é preciso uma base em Nest com configuração, erros, logs, autenticação e migrations funcionando.

## Objetivo
Ter uma API Nest que sobe localmente com toda a infraestrutura transversal pronta para receber módulos, e um schema versionado por migrations. Quem usa o app não percebe diferença: a produção continua na API legada até a [spec 004](../004-strangler-fig/spec.md).

## Requisitos funcionais
- **RF-01** — `apps/api` vira o pacote `@estoque/api`, em NestJS e TypeScript `strict`, com scripts de desenvolvimento, build, typecheck e testes integrados aos comandos da raiz.
- **RF-02** — As variáveis de ambiente são validadas na subida. Configuração inválida impede a API de iniciar e informa quais variáveis estão erradas.
- **RF-03** — O Prisma mapeia todas as tabelas e enums atuais, com modelos em `PascalCase` e campos em `camelCase`, sem renomear nada no banco.
- **RF-04** — Uma migration baseline reproduz o schema atual. Num banco vazio ela cria tudo; num banco existente ela é apenas registrada como aplicada.
- **RF-05** — Uma migration cria a trigger `set_updated_at` em todas as tabelas que têm a coluna `updated_at`.
- **RF-06** — Um seed idempotente preenche categorias, unidades e UFs com os mesmos valores do legado.
- **RF-07** — `pnpm db:setup` e os testes automatizados passam a preparar o banco pelas migrations e pelo seed.
- **RF-08** — `GET /health` responde `{ "status": "ok" }` sem consultar o banco.
- **RF-09** — Entrada e saída das rotas do Nest são validadas com os schemas de `packages/contracts`.
- **RF-10** — Todo erro das rotas do Nest sai no formato RFC 9457, com os campos de compatibilidade do [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md).
- **RF-11** — A API escreve logs estruturados e atribui um id de correlação a cada requisição, devolvido na resposta.
- **RF-12** — As rotas do Nest exigem autenticação por padrão e aceitam os tokens emitidos pelo legado. Rotas públicas são marcadas explicitamente.
- **RF-13** — O CORS aceita as mesmas origens configuradas para o legado.
- **RF-14** — O OpenAPI gerado a partir dos schemas fica disponível em `/api/docs`.
- **RF-15** — Os testes de integração com Postgres rodam no CI, e o README explica como preparar e rodar a nova API.

## Regras de negócio
- **RN-01** — Nenhuma tabela, coluna, índice, constraint ou enum existente é removido ou alterado. A API legada continua funcionando sobre o schema migrado.
- **RN-02** — Esta spec não altera o banco de produção nem o deploy no Render.
- **RN-03** — Testes automatizados e `pnpm db:setup` só acessam Postgres local ou em container.
- **RN-04** — O guard aceita exatamente os tokens que o legado aceita e expõe o mesmo usuário (`id` e `email`).

## Requisitos não funcionais
- **RNF-01** — Logs e respostas de erro não contêm token, senha, `Authorization` nem corpo de requisição. Respostas de erro também não contêm stack ou SQL.
- **RNF-02** — A mensagem de configuração inválida cita o nome da variável e nunca o valor.
- **RNF-03** — Os scripts funcionam no Windows e no Linux, e `pnpm verify` continua sem exigir banco.
- **RNF-04** — O CI completo continua terminando em até 10 minutos.
- **RNF-05** — Custo mensal adicional = R$ 0.

## Critérios de aceite
- **CA-01** (RF-01, RNF-03) — **Dado** um clone limpo **quando** rodo `pnpm verify` e `pnpm build` sem banco **então** os dois passam e incluem `@estoque/api`.
- **CA-02** (RF-02, RNF-02) — **Dado** que `JWT_SECRET` está ausente ou `DATABASE_URL` é inválida **quando** inicio a API **então** o processo encerra com erro citando a variável, sem mostrar valores.
- **CA-03** (RF-03, RF-04, RN-01) — **Dado** um banco vazio **quando** aplico a baseline **então** tabelas, colunas, enums, índices, constraints e extensões são iguais aos criados por `legacy/api/database.sql`, e o Prisma lê cada tabela.
- **CA-04** (RF-04, RN-01) — **Dado** um banco criado por `database.sql` e com dados **quando** registro a baseline e aplico as demais migrations **então** os dados continuam lá e nenhuma tabela é recriada.
- **CA-05** (RF-05) — **Dado** uma linha em cada tabela com `updated_at` **quando** ela é atualizada sem informar a coluna **então** `updated_at` avança.
- **CA-06** (RF-06) — **Dado** um banco migrado **quando** rodo o seed duas vezes **então** há 9 categorias, 10 unidades e 27 UFs, iguais às do legado.
- **CA-07** (RF-07, RN-01, RN-03) — **Dado** um banco local preparado por `pnpm db:setup` **quando** rodo o teste de fluxo do legado **então** ele passa; com uma URL remota, `pnpm db:setup` continua recusando.
- **CA-08** (RF-08, RF-12) — **Dado** o banco indisponível **quando** chamo `GET /health` sem token **então** recebo `200` com `{ "status": "ok" }`.
- **CA-09** (RF-09, RF-10) — **Dado** uma rota de teste com schema de entrada **quando** envio um corpo inválido **então** recebo `422` em `application/problem+json`, com `errors[]` indicando os campos e `details` em lista de mensagens.
- **CA-10** (RF-09, RF-10, RNF-01) — **Dado** uma rota de teste que devolve dados fora do contrato ou lança um erro inesperado **quando** ela é chamada **então** recebo `500` genérico em português, sem detalhes internos.
- **CA-11** (RF-10) — **Dado** qualquer erro do Nest **quando** leio a resposta **então** ela tem `type`, `title`, `status`, `detail`, `instance` e `error` igual a `detail`.
- **CA-12** (RF-11, RNF-01) — **Dado** uma requisição autenticada **quando** ela termina **então** o log traz método, rota, status, duração e o mesmo id de correlação devolvido na resposta, sem o token.
- **CA-13** (RF-12, RN-04) — **Dado** um token emitido pelo legado **quando** chamo uma rota protegida de teste **então** o acesso é liberado com o `id` e o `email` do token.
- **CA-14** (RF-12) — **Dado** uma rota protegida de teste **quando** chamo sem token, com token expirado ou com assinatura inválida **então** recebo `401`.
- **CA-15** (RF-13) — **Dado** uma origem configurada **quando** ela faz preflight **então** a resposta libera essa origem; uma origem desconhecida não recebe liberação.
- **CA-16** (RF-14) — **Dado** a API no ar **quando** abro `/api/docs` e o documento OpenAPI **então** a interface carrega e `/health` aparece com o schema do contrato.
- **CA-17** (RF-15, RNF-04) — **Dado** um PR **quando** o CI roda **então** os testes de integração executam contra Postgres em container e uma falha neles bloqueia o merge.
- **CA-18** (RN-02, RNF-05) — **Dado** a spec concluída **quando** confiro o Render e o banco de produção **então** o Render continua rodando o legado no plano Free e o banco segue sem `_prisma_migrations`.

## Fora de escopo
- Montar o legado, criar o Dockerfile, aplicar migrations em produção e publicar no Render — [spec 004](../004-strangler-fig/spec.md).
- Módulos de negócio, emissão de token e `HouseholdScope` — Etapa 3 em diante.
- Idempotência, outbox, rate limit e endpoints internos — Etapas 4 a 6.
- OpenTelemetry, métricas e Sentry — Etapa 8.
- Corrigir problemas do modelo de dados, como o lost update e `media_url` — Etapa 4.

## Perguntas em aberto
- —
