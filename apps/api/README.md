# apps/api

API em NestJS 12 e TypeScript (pacote `@estoque/api`), criada na [Etapa 2](../../docs/05-roadmap.md#etapa-2--api-nest-esqueleto-transversais-e-strangler-fig).

**Estado atual:** em produção, com a base transversal e os módulos `account`, `household`, `catalog` e `inventory`. O mesmo processo carrega a API legada e entrega a ela toda rota que o Nest não atende.

## Como rodar

Copie `.env.example` para `.env`. O arquivo reúne as variáveis do Nest e do legado. A configuração é validada na subida; se estiver inválida, o processo encerra citando só os nomes das variáveis.

O `pnpm dev` da raiz sobe esta API junto com o web.

- Saúde: http://localhost:3001/health
- OpenAPI: http://localhost:3001/api/docs (documento em `/api/docs-json`)

| Comando                                      | O que faz                                      |
| -------------------------------------------- | ---------------------------------------------- |
| `pnpm --filter @estoque/api dev`             | Sobe só esta API e reinicia a cada mudança     |
| `pnpm --filter @estoque/api build`           | Gera o cliente Prisma e compila para `dist/`   |
| `pnpm --filter @estoque/api start:container` | Aplica migrations pendentes e sobe o build     |
| `pnpm --filter @estoque/api test`            | Roda os testes sem banco                       |
| `pnpm test:e2e` (na raiz)                    | Roda os testes de integração (`*.int.spec.ts`) |

## Organização

| Pasta                        | Responsabilidade                                        |
| ---------------------------- | ------------------------------------------------------- |
| `src/startup`                | Migrations na subida do container e desligamento        |
| `src/server.ts`              | Servidor HTTP único, com log e despachante              |
| `src/legacy-bridge`          | Único acesso ao legado e escolha de quem atende         |
| `src/legacy-bridge/compat`   | Implementações transitórias de contextos legados        |
| `src/modules`                | Módulos de negócio                                      |
| `src/modules/inventory`      | Estoque em hexagonal: saldo, rascunhos e confirmações   |
| `src/shared/config`          | Único ponto de leitura do ambiente; injete `APP_CONFIG` |
| `src/shared/database`        | `PrismaService`, `TransactionRunner` e seed             |
| `src/shared/logging`         | Logs pino e `X-Request-Id`                              |
| `src/shared/errors`          | Filtro RFC 9457 e `DomainErrorRegistry`                 |
| `src/shared/validation`      | Validação global com os contratos                       |
| `src/shared/auth`            | Guard JWT, `@Public()`, `@CurrentUser()`, `TokenIssuer` |
| `src/shared/household-scope` | `HouseholdScope`, `@Scoped()` e `@CurrentScope()`       |
| `src/shared/rate-limit`      | Limite diário em memória e `@DailyLimit()`              |
| `src/shared/idempotency`     | `Idempotency-Key` e respostas guardadas                 |
| `src/shared/pagination`      | Cursor opaco para paginação                             |
| `src/shared/email`           | Envio de e-mail (`SafeEmail`), hoje só prévia           |
| `src/shared/health`          | `GET /health`                                           |
| `src/shared/openapi`         | Swagger e `@ContractResponse()`                         |
| `prisma`                     | Schema, migrations e entrada do seed                    |
| `test`                       | Apoio e rotas usadas só nos testes                      |

Toda rota exige token (documente com `@ApiBearerAuth()`), a menos que tenha `@Public()`. Use `@Body({ schema })` na entrada e `@ContractResponse(schema)` na saída. Para respostas em lista, passe o schema do item.

Rotas que acessam dados da casa usam `@Scoped()` e `@CurrentScope()`. Os repositórios recebem o `HouseholdScope` como primeiro argumento e filtram com `scopeWhere` (Prisma) ou `scopeSql` (`$queryRaw`).

## Estoque

O módulo `inventory` segue a arquitetura hexagonal. `domain/` e `application/` não conhecem Nest nem Prisma; `inventory-ledger.module.ts` e `inventory.module.ts` ligam as portas aos adapters com `useFactory`. Outros módulos consultam estimativas por `InventoryDirectory` e criam rascunhos de entrada e de baixa por `IntakeDraftsFacade`.

Em `products`, `inventory` grava `quantity`, `last_purchased_at`, `last_consumed_at`, `avg_weekly_usage` e `consumption_cycle_days` ([ADR-0025](../../docs/adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)). Altere o saldo só por `ApplyStockChanges`, dentro de uma transação. Uma trigger registra cada alteração em `stock_balance_audits`.

### Rascunhos de entrada

`inventory` atende `/api/intakes` e `/api/nf`. Os rascunhos nascem de texto (`parse-text`), foto (`parse-image`), nota fiscal (`parse-nf-qr`) ou preenchimento manual.

- `adapters/out/ai/`: se a IA falhar ou não estiver configurada, o texto passa pelo leitor heurístico. A foto fica só em memória.
- `adapters/out/nf/`: um leitor por UF. Para incluir outra, crie um `NfCollector` registre-o em `nf-collectors.ts` e habilite a UF em `NF_PRIORITY_STATES`. `PortalClient` só acessa os domínios oficiais da UF. `NF_MOCK_COLLECTOR=true` devolve uma nota fictícia.
- `adapters/out/catalog/`: consulta e casamento de produtos pelo serviço público do catálogo.
- `parse-text` e `parse-image` usam `@DailyLimit('parse')`, controlado por `AI_PARSE_DAILY_LIMIT`.

Os eventos `inventory.intake_drafted`, `inventory.parse_fallback`, `inventory.receipt_failed` e `inventory.nf_collected` não registram o conteúdo enviado. Erros `5xx` vão para o log, então guarde em campos privados qualquer dado vindo de fora.

### Rascunhos de baixa e atalhos

`inventory` atende `/api/stock-outs`. O saldo disponível e os avisos dos itens são sempre calculados no servidor.

`POST /api/products/:id/consume` e `/mark-out` alteram o saldo direto e ficam até a Etapa 7 ([ADR-0026](../../docs/adr/0026-atalhos-de-baixa-durante-a-migracao.md)). Quando o saldo muda, publicam `StockOutConfirmed` com `stockOutId` nulo.

Eventos: `inventory.stock_out_drafted` e `inventory.quick_stock_out`.

### Confirmação e idempotência

`ConfirmIntake` e `ConfirmStockOut` alteram o estoque uma única vez por rascunho. `Confirmer` envolve os dois em transação e idempotência. Respeite a ordem dos locks: chave, rascunho, nomes do catálogo e produtos por id. Os repositórios só gravam rascunhos (`WHERE status = 'draft'`).

Com `Idempotency-Key`, repetir a mesma requisição em até 24 h devolve a resposta original com `Idempotent-Replayed: true`. O controller entrega ao caso de uso a função que monta a resposta, para que o JSON guardado seja o do contrato.

Eventos: `inventory.intake_confirmed`, `inventory.stock_out_confirmed`, `idempotency.replayed` e `idempotency.mismatch`.

### Outbox

Os casos de uso publicam eventos pela porta `EventPublisher`, na mesma transação. `OutboxWorker` entrega na subida e após cada commit; em `NODE_ENV=test` ele não inicia sozinho, e os testes chamam `app.deliver()`.

Para reagir a um evento, implemente `EventConsumer` e registre-o em `EventConsumers` no `onModuleInit`. `handle` roda na transação que grava `processed_events`. O nome do consumidor é estável. Após 8 falhas o evento fica com `failed_at` preenchido; para reenfileirar, zere `attempts` e `failed_at` e reinicie a API.

Eventos: `outbox.delivered`, `outbox.delivery_failed`, `outbox.dead` e `outbox.worker_failed`.

### Financeiro

`finance` grava gastos só pelo consumidor `finance.record-purchase`. As rotas `/api/finance` leem views por `queries/finance.queries.ts`, com meses em UTC.

Eventos: `finance.purchase_recorded`.

### Lista de compras

`shopping` atende `/api/shopping-lists`, inclusive os links públicos. Para uma nova regra de sugestão, implemente `SuggestionRule` e inclua-a em `defaultGenerator()`. O consumidor `shopping.sync-list` atualiza a lista após entradas e baixas.

Eventos: `shopping.list_generated`, `shopping.list_synced`, `shopping.share_created` e `shopping.share_revoked`.

### Painel

`dashboard` atende `GET /api/dashboard/stats` com `DashboardStatsQuery`. Antes da leitura, `DashboardAlertsRefresh` reavalia os alertas; uma falha só gera log.

Eventos: `dashboard.alerts_failed`.

## Convivência com o legado

Uma rota registrada num controller do Nest passa a ser atendida por ele automaticamente. Antes de criar uma rota com parâmetro, confira se ela não captura um caminho fixo do legado. O despachante aceita segmentos fixos e parâmetros simples (`:id`).

O assistente legado cria rascunhos de entrada e de baixa pela ponte `src/legacy-bridge/intake-drafts.ts`, que chama `IntakeDraftsFacade`, e consulta os módulos novos por `src/legacy-bridge/chat-queries.ts`.

## Imagem Docker

Na raiz do repositório:

```bash
docker build -f apps/api/Dockerfile -t estoque-api .
pnpm test:image
```

Ao iniciar, o container aplica as migrations pendentes e o seed. Ao receber `SIGTERM`, espera as requisições em andamento por até 20 segundos.

## Migrations

1. Altere `prisma/schema.prisma`.
2. Gere o SQL sem aplicar: `pnpm --filter @estoque/api exec prisma migrate dev --create-only --name <acao_em_ingles>`.
3. Revise o arquivo gerado em `prisma/migrations/`. Ele não pode remover índices, `CHECK` ou triggers existentes.
4. Aplique com `pnpm db:setup` e rode `pnpm test:e2e`.

Em produção, o container aplica a migration ao iniciar. O seed só roda junto com uma migration pendente.

Enquanto a API legada usar o banco, siga expand/contract: adicione primeiro e só remova depois que nada mais usar a estrutura antiga.

## Deploy no Render

Serviço `estoque-inteligente-service-api` (plano Free):

| Campo                          | Valor                                                                                                             |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Source                         | `devRafaCoelho/estoque-inteligente`, branch `main`                                                                |
| Runtime                        | Docker                                                                                                            |
| Root Directory                 | vazio (raiz do repositório)                                                                                       |
| Dockerfile Path                | `apps/api/Dockerfile`                                                                                             |
| Docker Build Context Directory | `.`                                                                                                               |
| Docker Command                 | vazio (usa o `CMD` da imagem)                                                                                     |
| Health Check Path              | `/health`                                                                                                         |
| Auto-Deploy                    | After CI Checks Pass                                                                                              |
| Build Filters (Included Paths) | `apps/api/**`, `packages/contracts/**`, `legacy/api/**`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.dockerignore` |

As respostas trazem o cabeçalho `X-Request-Id`, e cada log de requisição indica em `upstream` quem atendeu. Ao atualizar o `packageManager` da raiz, atualize também a versão do pnpm no `Dockerfile`.

## Reverter o deploy

O legado avulso não serve mais como reversão: as rotas migradas para o Nest foram removidas dele.

- **Urgente:** no Render, abra Events, escolha o último deploy Docker bom e use Rollback. Depois reverta o commit, porque o próximo merge na `main` publica de novo.
- **Definitivo:** reverta o commit (`git revert`) num PR. Com o CI verde, o merge publica a correção.

Se a versão revertida trouxe uma migration, confira antes se o código anterior funciona com o schema atual.
