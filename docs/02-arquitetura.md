# 02 — Arquitetura alvo

Este documento descreve **onde o projeto quer chegar**. O estado atual está em [00-status-atual.md](./00-status-atual.md); o caminho, em [05-roadmap.md](./05-roadmap.md).

## Visão geral

```mermaid
flowchart LR
  subgraph Clientes
    WEB[Web app PWA<br/>React + Vite + TS]
    APP[App Android<br/>Capacitor, mesmo código]
  end
  subgraph API[API — NestJS monolito modular]
    MOD[Módulos por contexto]
    OUT[(Outbox)]
  end
  DB[(PostgreSQL<br/>Neon)]
  subgraph AWS[AWS — Always Free]
    SCH[EventBridge Scheduler]
    LBD[Lambda]
    SQS[SQS + DLQ]
    SSM[SSM Parameter Store]
  end
  EXT[Gemini · SEFAZ · Google OAuth · e-mail (API HTTP) · Web Push / FCM]
  OBS[Grafana Cloud + Sentry]

  WEB -->|HTTPS + JWT| API
  APP -->|HTTPS + JWT| API
  API --> DB
  MOD --> OUT --> DB
  SCH --> LBD -->|endpoint interno| API
  LBD --> SQS --> LBD
  SSM -.-> LBD
  API --> EXT
  API -.->|OpenTelemetry| OBS
  WEB -.-> OBS
```

| Peça | Tecnologia | Decisão |
|------|------------|---------|
| Repositório | Monorepo pnpm workspaces | [ADR-0003](./adr/0003-monorepo-com-contratos-compartilhados.md) |
| API | NestJS + TypeScript, monolito modular | [ADR-0004](./adr/0004-api-nestjs-monolito-modular.md) |
| Estilo por módulo | Camadas, hexagonal ou CQRS conforme o problema | [ADR-0005](./adr/0005-estilo-arquitetural-por-modulo.md) |
| Web | React + Vite + TypeScript, MUI, PWA | [ADR-0006](./adr/0006-web-react-vite-typescript-sem-next.md) |
| App nativo | Capacitor com bundle local | [ADR-0007](./adr/0007-app-nativo-com-capacitor.md), [ADR-0035](./adr/0035-app-android-e-push-fcm.md) |
| Banco | PostgreSQL no Neon, Prisma, migrations versionadas | [ADR-0008](./adr/0008-postgres-neon-prisma-migrations.md) |
| Efeitos entre módulos | Eventos de domínio + outbox transacional | [ADR-0010](./adr/0010-eventos-de-dominio-com-outbox.md) |
| Jobs e agendamento | AWS serverless (Scheduler, Lambda, SQS), infra em CDK | [ADR-0012](./adr/0012-aws-serverless-always-free.md), [ADR-0034](./adr/0034-aws-agendamento-fila-e-segredos.md) |
| Observabilidade | pino, OpenTelemetry, Grafana Cloud, Sentry | [ADR-0013](./adr/0013-observabilidade.md), [ADR-0033](./adr/0033-telemetria-explicita-e-opcional.md) |
| Branches | `main` única, branches curtas, PR com CI obrigatório | [ADR-0017](./adr/0017-branches-curtas-pr-ci-obrigatorio.md) |
| Migração | Strangler Fig: Nest assumiu as rotas aos poucos (concluída) | [ADR-0002](./adr/0002-reestruturacao-incremental-strangler-fig.md) |

Ferramentas de base: Node.js LTS, pnpm, TypeScript `strict`, Zod, Vitest (API e web), ESLint + Prettier, dependency-cruiser (lint de arquitetura), Docker, GitHub Actions.

## Estrutura do monorepo

```
estoque-inteligente/
├── apps/
│   ├── api/                 # NestJS
│   └── web/                 # React + Vite + Capacitor (android/ aqui dentro)
├── packages/
│   ├── contracts/           # Schemas Zod + tipos da API (fonte única do contrato)
│   └── config/              # tsconfig, eslint e prettier compartilhados
├── infra/                   # AWS CDK (TypeScript)
├── observability/           # Painel e alertas do Grafana
├── labs/kubernetes/         # Laboratório local de Kubernetes
├── tools/                   # Scripts da raiz
├── docs/
├── .cursor/                 # rules e skills do projeto
├── .github/workflows/       # CI no GitHub Actions
├── docker-compose.yml       # Postgres local (+ Grafana e SQS opcionais)
├── AGENTS.md
└── package.json             # scripts da raiz, incluindo `pnpm verify`
```

O web app em `apps/web` foi convertido para TypeScript na Etapa 7. A API legada foi removida na Etapa 6. A landing page fica fora do monorepo por enquanto.

## API

### Módulos e estilo de cada um

Monolito modular: um deploy, fronteiras fortes entre módulos. O estilo de cada módulo segue a regra do [ADR-0005](./adr/0005-estilo-arquitetural-por-modulo.md): **o mais simples que resolve**.

| Módulo (`apps/api/src/modules/`) | Contexto | Estilo | Por quê |
|-------------------------------|----------|--------|---------|
| `account` | Conta | Camadas | CRUD + autenticação; provedores OAuth via Strategy |
| `household` | Casa | Camadas | CRUD + regra de escopo, sem integrações |
| `catalog` | Catálogo | Camadas | CRUD + busca por similaridade (`pg_trgm`) |
| `inventory` | Estoque (entrada, baixa, razão) | **Hexagonal + DDD** | Regras fortes (preview, confirmação, saldo) e várias integrações (IA, SEFAZ por UF) |
| `shopping` | Lista | Camadas + Strategy | Regras de sugestão plugáveis; reage a eventos |
| `finance` | Financeiro | Camadas (escrita por evento) + **CQRS** na leitura | Gastos nascem de evento; leitura agregada por mês/categoria |
| `dashboard` | Painel | **Só consultas (CQRS)** | Leitura agregada de vários contextos, sem escrita |
| `notifications` | Notificações | **Hexagonal (saída)** | Vários canais: in-app, Web Push, FCM, e-mail |
| `assistant` | Assistente | Hexagonal (porta de LLM) | Provedor de IA trocável; ferramentas chamam casos de uso de outros módulos |

Código transversal em `apps/api/src/shared/`: configuração validada, Prisma, erros, logger, autenticação (guards), escopo da casa, idempotência, outbox, rate limit, observabilidade. Configuração, Prisma, erros, logger, autenticação, validação, `/health` e OpenAPI já existem desde a [spec 003](./specs/003-api-nest-esqueleto/spec.md). A [spec 005](./specs/005-modulo-account/spec.md) trouxe o primeiro módulo de negócio (`account`), a emissão de token, o contexto de transação (`TransactionRunner`) e o envio de e-mail em modo de prévia. A [spec 006](./specs/006-modulo-household/spec.md) trouxe o módulo `household` e o `HouseholdScope`, em `shared/household-scope`. A [spec 007](./specs/007-modulo-catalog/spec.md) trouxe o módulo `catalog`, com busca por `pg_trgm` em SQL direto e paginação por cursor em `shared/pagination`. Com ela, a Etapa 3 terminou.

A [spec 008](./specs/008-dominio-inventory/spec.md) criou a base hexagonal do módulo `inventory`: domínio, razão de estoque e estimativa de consumo. `InventoryLedgerModule` não depende do catálogo e fornece a ele o `ProductStock`; outros módulos consultam estimativas por `InventoryDirectory`. A tabela `products` é dividida por colunas ([ADR-0025](./adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)): `inventory` grava `quantity`, `last_purchased_at`, `last_consumed_at`, `avg_weekly_usage` e `consumption_cycle_days`, e `catalog` grava as demais. Toda alteração de saldo é auditada em `stock_balance_audits`.

A [spec 009](./specs/009-entrada-texto-foto-nf/spec.md) trouxe as primeiras rotas de `inventory`: os rascunhos em `/api/intakes` (texto, foto, nota fiscal, criação manual, consulta, edição e cancelamento) e as consultas em `/api/nf`. `InventoryModule` liga esses casos de uso aos adapters de IA, de notas fiscais e do catálogo, este pelo serviço público `CatalogDirectoryService`. Cada UF tem um `NfCollector`, escolhido por `NfCollectorFactory`, e `PortalClient` só acessa os portais oficiais daquela UF. O limite diário de IA ficou em `shared/rate-limit`.

A [spec 010](./specs/010-baixa/spec.md) trouxe os rascunhos em `/api/stock-outs`, que reutilizam o leitor de texto e o casamento de produtos. Os atalhos de baixa imediata criados nela foram removidos na Etapa 7 ([ADR-0032](./adr/0032-encerramento-das-excecoes-da-migracao.md)).

A [spec 011](./specs/011-confirmacao-idempotente/spec.md) trouxe `ConfirmIntake` e `ConfirmStockOut` e encerrou a Etapa 4: toda escrita de estoque passa por `inventory`. Cada confirmação roda numa transação que trava, nesta ordem, a chave de idempotência, o rascunho, os nomes do catálogo e os produtos por id. O catálogo resolve e cria produtos por `CatalogDirectoryService.prepareIntake`. A idempotência fica em `shared/idempotency` e chega aos casos de uso pela porta `IdempotencyGuard`.

A [spec 012](./specs/012-outbox/spec.md) trouxe o outbox em `shared/outbox`. `inventory` publica `IntakeConfirmed` e `StockOutConfirmed` pela porta `EventPublisher`, e a regra `inventory-no-consumers` do lint de arquitetura impede que ele importe `finance` ou `shopping`. O gasto e a reavaliação de alertas são consumidores desses eventos. O campo `purchase` da resposta usa um id reservado na confirmação ([ADR-0028](./adr/0028-entrega-do-outbox-e-campo-purchase.md)).

A [spec 013](./specs/013-modulo-finance/spec.md) trouxe o módulo `finance`. `PurchaseConsumer` cria o gasto a partir de `IntakeConfirmed`, e as rotas `/api/finance` leem views por consultas dedicadas em `queries/`. Outros módulos leem o financeiro por `FinanceReader` ([ADR-0029](./adr/0029-consultas-de-leitura-entre-contextos.md)).

A [spec 014](./specs/014-modulo-shopping/spec.md) trouxe o módulo `shopping`, em camadas, com as regras de sugestão como estratégias em `suggestions/`. `ShoppingSyncConsumer` retira da lista os itens comprados e recalcula sugestões após baixas. `ShoppingDataModule` atende `catalog` e `household` sem criar ciclo.

A [spec 015](./specs/015-dashboard-cqrs/spec.md) trouxe o módulo `dashboard`, só com a consulta `DashboardStatsQuery`. O controller pede a reavaliação dos alertas por `DashboardAlertsRefresh` antes de ler ([ADR-0030](./adr/0030-gatilhos-e-agendamento-dos-alertas.md)).

A [spec 016](./specs/016-modulo-notifications/spec.md) trouxe o módulo `notifications`, hexagonal de saída. `EvaluateAlerts` gera alertas por evento do outbox, por agendamento e na leitura, e `Dispatcher` os entrega pelos canais in-app, Web Push e e-mail. `catalog` publica `CatalogChanged`. Os jobs `/internal/jobs/*` são protegidos por `shared/internal-jobs`.

A [spec 017](./specs/017-modulo-assistant/spec.md) trouxe o módulo `assistant`. `LlmProvider` escolhe uma `AssistantTool` por mensagem; as ferramentas leem dados e criam rascunhos pelos serviços públicos de `catalog`, `inventory`, `shopping` e `finance`. O limite diário passa pela porta `RateLimiter`.

A [spec 022](./specs/022-fim-das-excecoes-da-migracao/spec.md) removeu as exceções da migração: o saldo só muda por rascunho confirmado, e `ProductStock` passou a expor apenas o histórico.

As specs [023](./specs/023-opentelemetry/spec.md) e [024](./specs/024-metricas-e-slos/spec.md) trouxeram `shared/telemetry`. Spans explícitos cobrem HTTP, banco, IA, SEFAZ e outbox; o `X-Request-Id` gerado é o trace id. `MeteredInventoryLogger` deriva as métricas de negócio dos eventos de `inventory` ([ADR-0033](./adr/0033-telemetria-explicita-e-opcional.md)).

As specs 025 a 027 criaram `infra/`. Uma Lambda agendada chama o monitor e enfileira um digest por pessoa; outra entrega cada um. A API não acessa a AWS ([ADR-0034](./adr/0034-aws-agendamento-fila-e-segredos.md)).

### Estrutura de pastas

Módulo em camadas:

```
modules/catalog/
├── catalog.module.ts
├── products.controller.ts
├── product.service.ts
├── product.repository.ts
└── product.service.spec.ts
```

Módulo hexagonal:

```
modules/inventory/
├── inventory.module.ts               # composition root do módulo (liga portas a adapters)
├── domain/                           # entidades, value objects, eventos — zero dependência externa
│   ├── intake.ts                     # agregado Intake (draft → confirmed)
│   ├── quantity.ts                   # VO Quantity(value, unit)
│   └── events.ts                     # IntakeConfirmed, StockOutConfirmed
├── application/
│   ├── ports/                        # interfaces: IntakeRepository, ReceiptParser, NfCollector…
│   └── use-cases/                    # ParseReceiptPhoto, ConfirmIntake…
└── adapters/
    ├── in/http/                      # controllers
    └── out/
        ├── persistence/              # repositórios Prisma
        ├── ai/                       # GeminiReceiptParser, HeuristicReceiptParser
        └── nf/                       # um collector por UF + factory
```

### Regras de dependência

Verificadas no CI pelo dependency-cruiser (`.dependency-cruiser.cjs`, via `pnpm verify`):

1. `domain/` não importa nada de fora do próprio `domain/` (nem Nest, nem Prisma, nem Zod).
2. `application/` importa só `domain/` e as próprias `ports/`.
3. `adapters/` implementam portas; só eles importam Prisma, SDKs e HTTP.
4. Um módulo **não importa repositório nem domínio de outro módulo**. Comunicação entre módulos: serviço público exportado pelo módulo (leitura/comando síncrono) ou evento de domínio (efeito colateral).
5. `shared/` não importa nenhum módulo.

### Comunicação entre módulos

```mermaid
sequenceDiagram
  participant U as Usuário
  participant INV as inventory
  participant DB as Postgres
  participant W as Outbox worker
  participant FIN as finance
  participant SHP as shopping

  U->>INV: POST /api/intakes/{id}/confirm (Idempotency-Key)
  INV->>DB: transação: movimentações + saldo + outbox(IntakeConfirmed)
  INV-->>U: 200 IntakeDetail
  W->>DB: lê outbox pendente
  W->>FIN: IntakeConfirmed → cria purchase
  W->>SHP: IntakeConfirmed → atualiza lista
  W->>DB: marca evento processado
```

- O evento é gravado **na mesma transação** da escrita (outbox), então não se perde.
- Consumidores são **idempotentes** (tabela de eventos processados por consumidor).
- O worker roda dentro da API (na subida, após cada commit e enquanto houver pendências; [ADR-0028](./adr/0028-entrega-do-outbox-e-campo-purchase.md)). Fila externa só se o volume exigir. Eventos que esgotam as tentativas voltam à fila por `POST /internal/jobs/outbox-retry`.
- Nos efeitos que precisam ser atômicos, o módulo chamador declara uma interface estreita e participa da mesma transação ([ADR-0022](./adr/0022-efeitos-entre-contextos-antes-do-outbox.md)). Os efeitos da confirmação de entrada e de baixa seguem o [ADR-0025](./adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md) e o [ADR-0028](./adr/0028-entrega-do-outbox-e-campo-purchase.md).

### Convenções da API

| Tema | Convenção |
|------|-----------|
| Rotas | Mantêm o caminho herdado (`/api/<recurso>`) = contrato v1 implícito. Quebra de contrato → `/api/v2/...` (a única exceção foi o [ADR-0032](./adr/0032-encerramento-das-excecoes-da-migracao.md)) |
| Recursos | Substantivos no plural, kebab-case (`/api/stock-outs`) |
| Validação | Schemas Zod de `packages/contracts` passados direto aos decorators do Nest 12 (`StandardSchemaValidationPipe` e `StandardSchemaSerializerInterceptor`, [ADR-0019](./adr/0019-validacao-zod-nativa-do-nest.md)) |
| Erros | RFC 9457 (Problem Details) num filtro global: `type`, `title`, `status`, `detail`, `instance`, `errors[]`, mais extensões tipadas opcionais, como `code` e `fallback` ([ADR-0032](./adr/0032-encerramento-das-excecoes-da-migracao.md)) |
| Idempotência | `Idempotency-Key` obrigatória em `confirm` de entrada e baixa ([ADR-0032](./adr/0032-encerramento-das-excecoes-da-migracao.md)); sem ela, `422`. A mesma chave devolve a resposta original por 24 h, com `Idempotent-Replayed: true`; reusá-la com outro conteúdo dá `422` |
| Paginação | Por cursor (`?cursor=&limit=`) nas listagens que crescem (movimentações, notificações, mensagens). Em `/api/products` é opcional, porque os seletores usam o catálogo inteiro |
| Autenticação | JWT no header `Authorization: Bearer` (sem cookie), compatível com web e app |
| Autorização | Todo acesso a dado de casa passa pelo `HouseholdScope`: `@Scoped()` resolve o escopo uma vez por requisição, `@CurrentScope()` o entrega e os repositórios filtram com `scopeWhere` ou `scopeSql` |
| Documentação | OpenAPI gerado a partir dos schemas, servido em `/api/docs` |
| Endpoints internos | `/internal/*`, `@InternalJobs()`, protegidos por segredo compartilhado ou OIDC do GitHub Actions ([ADR-0030](./adr/0030-gatilhos-e-agendamento-dos-alertas.md)); chamados pelo agendador |
| Rate limit de IA | Porta `RateLimiter`; implementação em memória (1 instância) trocável por Redis |

### Migração com Strangler Fig

Durante as Etapas 2 a 6, a API Nest foi a **única porta de entrada**, e um despachante entregava ao Express legado, no mesmo processo, as rotas ainda não migradas. A migração terminou com a [spec 018](./specs/018-desligar-legado/spec.md), que removeu o despachante, as pontes e o legado. Detalhes no [ADR-0002](./adr/0002-reestruturacao-incremental-strangler-fig.md) e no [design da spec 004](./specs/004-strangler-fig/design.md).

## Contratos (`packages/contracts`)

- Um arquivo por contexto (`intake.ts`, `product.ts`…), exportando schemas Zod e tipos inferidos (`z.infer`).
- A API valida entrada e saída com eles; o web os usa no cliente HTTP e nos formulários (`react-hook-form` + `zodResolver`).
- Teste de contrato: resposta real da API validada contra o schema.
- Mudança que quebra o contrato exige ADR e nova versão de rota.

## Web e app

### Shell (estado alvo da Etapa 12)

Enquanto as specs 032 a 036 estiverem em rascunho, o app autenticado ainda usa o layout atual. O alvo ([ADR-0037](./adr/0037-shell-de-app-nav-flutuante-e-sidebar.md), [ADR-0038](./adr/0038-navegacao-centrada-no-produto-e-na-nota.md)): pílula flutuante no toque, sidebar no desktop, MUI como base visual, compra pela nota como ação central e página do produto como hub.

### Estrutura (`apps/web/src/`)

O cliente HTTP valida cada resposta com o schema do contrato. `shared/` e `platform/` não dependem das features ([ADR-0031](./adr/0031-organizacao-do-web-e-cliente-tipado.md)).

```
app/            # router, providers, layout
features/       # uma pasta por contexto: pages, components, hooks, api
shared/         # ui, lib, api-client tipado, api, sessão, monitoramento e offline
platform/       # recursos nativos, cada um com implementação web e nativa
```

### Camada `platform/`

O código das features **nunca** chama API do navegador ou plugin do Capacitor diretamente; sempre passa por `platform/`.

| Recurso | Web | Nativo (Capacitor) |
|---------|-----|--------------------|
| `storage` (token, preferências) | `sessionStorage` | `@capacitor/preferences` |
| `camera` / leitura de QR | input de arquivo + `@zxing/browser` | `@capacitor/camera` + `@capacitor/barcode-scanner` |
| `voice` | Web Speech API | `@capacitor-community/speech-recognition` |
| `push` | Web Push (service worker) | `@capacitor/push-notifications` (FCM) |
| `socialAuth` | Google Identity Services | `@capgo/capacitor-social-login` (Google bloqueia login em WebView) |
| `share` | Clipboard e Web Share | `@capacitor/clipboard`, `@capacitor/share` e `@capacitor/browser` |
| `network` | Eventos `online`/`offline` e resultado das chamadas | A mesma implementação |

- O service worker do PWA só é registrado na web. As implementações nativas só entram no build Android.
- CORS da API aceita a origem do web e, sempre, as do Capacitor (`capacitor://localhost`, `https://localhost`).
- O app carrega o bundle local (`webDir: dist-android`), não um site remoto ([ADR-0007](./adr/0007-app-nativo-com-capacitor.md)).

### Offline parcial

[ADR-0036](./adr/0036-offline-parcial-no-cliente.md). `shared/offline/` guarda a última cópia de produtos e da lista ativa e uma fila de baixas confirmadas no preview. Ao voltar a conexão, a fila cria o rascunho, grava o id e confirma com corpo e `Idempotency-Key` fixos. Os dados acompanham a sessão: duram entre aberturas no Android e enquanto a aba existir na web.

## Infra e operação

| Tema | Alvo |
|------|------|
| Container | Dockerfile multi-stage da API (imagem mínima, usuário não root, desligamento gracioso) |
| Local | `docker compose up` sobe o Postgres; API e web rodam com `pnpm dev` |
| CI | GitHub Actions: `pnpm verify` (typecheck, lint, formatação, lint de arquitetura, testes) + build + `pnpm test:e2e` com Postgres em container + teste da imagem Docker; obrigatório para o merge na `main` |
| Deploy | API via Docker no Render free, depois que o CI passa; web na Vercel; migrations pendentes aplicadas na subida do container ([ADR-0021](./adr/0021-migrations-na-subida-do-container.md)) |
| Agendamento | EventBridge Scheduler → Lambda → `/internal/jobs/*` (acorda a API). Até a Etapa 9, GitHub Actions |
| Filas | SQS + DLQ para fan-out do digest e, opcionalmente, parse assíncrono da foto |
| Segredos | SSM Parameter Store (padrão, gratuito); `.env` só local |
| IaC | AWS CDK em `infra/` |
| Observabilidade | Logs JSON (pino) com id de correlação; traces e métricas via OpenTelemetry → Grafana Cloud; erros no Sentry. Exportação opcional e sem dados do usuário |

Ambientes e custos: [04-ambientes-e-deploy.md](./04-ambientes-e-deploy.md).

## Fora da arquitetura (e por quê)

GraphQL, BFF dedicado, microsserviços e Kubernetes em produção não entram: um cliente (web/app com o mesmo código), um time de uma pessoa, volume doméstico. Kubernetes aparece só como laboratório local opcional ([roteiro](../labs/kubernetes/README.md)). Ver [ADR-0014](./adr/0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md).
