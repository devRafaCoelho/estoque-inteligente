# 03 — Banco de dados

## Estado atual

**Fonte da verdade:** as migrations do Prisma em `apps/api/prisma/migrations/`. A `0_baseline` é uma cópia do `database.sql` da antiga API legada, e as seguintes criam a trigger `set_updated_at`, um índice de trigramas nos apelidos, a auditoria de saldo, `idempotency_keys`, o outbox e as views do financeiro, e removem `stock_intakes.media_url`. Os catálogos (categorias, unidades, UFs) vêm de um seed idempotente. A API acessa o banco pelo Prisma.

No ambiente local, o PostgreSQL roda no `docker-compose.yml` e `pnpm db:setup` aplica migrations e seed. O banco de produção adotou a baseline em 2026-12-29 ([spec 004](./specs/004-strangler-fig/spec.md)). Desde então, o container da API aplica as migrations pendentes e o seed ao iniciar, pela conexão direta do Neon ([ADR-0021](./adr/0021-migrations-na-subida-do-container.md)). O legado embutido não altera o schema.

| Convenção | Valor |
|-----------|-------|
| SGBD | PostgreSQL 17 (Neon) |
| Extensões | `pgcrypto` (UUID), `pg_trgm` (busca por similaridade) |
| IDs | UUID (`gen_random_uuid()`) |
| Datas | `TIMESTAMPTZ` |
| Nomes | `snake_case`, tabelas no plural |
| Escopo | `user_id` (conta individual) e `household_id` opcional (casa) |

### Tabelas por contexto

| Contexto | Tabelas |
|----------|---------|
| Conta | `users`, `user_auth_identities`, `password_reset_tokens`, `user_preferences` |
| Casa | `households`, `household_members`, `household_invites` |
| Catálogo | `products`, `product_aliases`, `product_categories`, `stock_units`, `brazilian_states` |
| Estoque | `stock_intakes`, `stock_intake_items`, `stock_outs`, `stock_out_items`, `stock_movements`, `stock_balance_audits` |
| Financeiro | `purchases`, `purchase_items` |
| Lista | `shopping_lists`, `shopping_list_items`, `shopping_list_shares` |
| Notificações | `notifications`, `push_subscriptions`, `push_devices` |
| Assistente | `chat_sessions`, `chat_messages` |
| Operação | `nf_collector_logs` |

```mermaid
erDiagram
  USERS ||--o{ USER_AUTH_IDENTITIES : autentica
  USERS ||--|| USER_PREFERENCES : configura
  USERS ||--o{ HOUSEHOLDS : dono
  HOUSEHOLDS ||--o{ HOUSEHOLD_MEMBERS : membros
  HOUSEHOLDS ||--o{ HOUSEHOLD_INVITES : convites
  USERS ||--o{ PRODUCTS : possui
  HOUSEHOLDS ||--o{ PRODUCTS : compartilha
  PRODUCTS ||--o{ PRODUCT_ALIASES : aliases
  USERS ||--o{ STOCK_INTAKES : compra
  STOCK_INTAKES ||--o{ STOCK_INTAKE_ITEMS : itens
  USERS ||--o{ STOCK_OUTS : consome
  STOCK_OUTS ||--o{ STOCK_OUT_ITEMS : itens
  PRODUCTS ||--o{ STOCK_MOVEMENTS : movimenta
  PRODUCTS ||--o{ STOCK_BALANCE_AUDITS : audita
  USERS ||--o{ IDEMPOTENCY_KEYS : repete
  USERS ||--o{ PURCHASES : gasta
  PURCHASES ||--o{ PURCHASE_ITEMS : linhas
  USERS ||--o{ SHOPPING_LISTS : monta
  HOUSEHOLDS ||--o{ SHOPPING_LISTS : compartilha
  SHOPPING_LISTS ||--o{ SHOPPING_LIST_ITEMS : itens
  SHOPPING_LISTS ||--o{ SHOPPING_LIST_SHARES : links
  USERS ||--o{ NOTIFICATIONS : recebe
  USERS ||--o{ PUSH_SUBSCRIPTIONS : push
  USERS ||--o{ CHAT_SESSIONS : conversa
  CHAT_SESSIONS ||--o{ CHAT_MESSAGES : msgs
```

Enums principais: `product_category`, `stock_unit`, `intake_source` (natural_language, nf_qr, receipt_photo, manual, chat), `intake_status` (draft, confirmed, cancelled), `stock_out_source`, `movement_type` (in, out, adjust), `shopping_item_origin`, `notification_type`, `auth_provider`. Lista completa em `docs/historico/DATABASE.md`.

### Saldo e auditoria

A tabela `products` tem dois donos ([ADR-0025](./adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)). O módulo `inventory` grava `quantity`, `last_purchased_at`, `last_consumed_at`, `avg_weekly_usage` e `consumption_cycle_days`; `catalog` grava as demais colunas.

- **Concorrência:** `PrismaStockLedger` trava os produtos em ordem de id (`FOR NO KEY UPDATE`) e grava com `quantity = quantity + delta`, na mesma transação das movimentações.
- **Auditoria:** a trigger `trg_products_audit_balance` grava em `stock_balance_audits` toda variação de `products.quantity`. Autor e origem vêm dos parâmetros de transação `estoque.actor_id` e `estoque.audit_origin`; sem eles, `actor_id` fica nulo e `origin` vale `unattributed`.
- **Imutabilidade:** `trg_stock_balance_audits_immutable` recusa `UPDATE` e `DELETE`, exceto a cascata de um produto apagado fisicamente. A consulta é feita direto no banco.

### Idempotência

`idempotency_keys` guarda a resposta de cada confirmação bem-sucedida feita com `Idempotency-Key`. A chave primária é `(user_id, key)`. A reserva usa `INSERT … ON CONFLICT DO NOTHING` na mesma transação da confirmação, então uma requisição concorrente espera e uma falha desfaz a reserva. Cada chave vale 24 h; até 100 vencidas são apagadas a cada nova reserva, pelo índice `idx_idempotency_keys_expires_at`. Como a exclusão de conta só anonimiza o usuário, `AccountDeletionService` apaga as chaves explicitamente.

### Outbox

`outbox_events` guarda os eventos gravados na mesma transação da alteração de estoque ([spec 012](./specs/012-outbox/spec.md)). O worker reserva um evento por vez com `FOR UPDATE SKIP LOCKED`, soma uma tentativa e adia `available_at` em 60 s. Cada consumidor insere em `processed_events` na mesma transação do efeito. Depois de 8 falhas, `failed_at` é preenchido e o evento fica guardado até ser reprocessado. `trace_parent` liga a entrega ao trace de origem. Eventos entregues há mais de 30 dias são apagados em lotes de 100. A exclusão de conta apaga os entregues e mantém os pendentes.

### Views do financeiro

`v_monthly_spend` e `v_monthly_spend_by_category` agregam gastos por usuário e mês em UTC. `v_product_consumption_cost` traz o custo semanal estimado dos produtos ativos com preço e consumo. As views existem só no SQL das migrations: para alterar o tipo de uma coluna usada por elas, remova e recrie a view na mesma migration.

### Consultas do painel

`DashboardStatsQuery` lê `products` e `notifications` em três comandos SQL, sem gravar ([ADR-0029](./adr/0029-consultas-de-leitura-entre-contextos.md)). A regra de situação do estoque aparece em SQL, e um teste a compara com a do catálogo.

### Problemas encontrados no modelo atual

| Problema | Onde | Tratamento planejado |
|----------|------|----------------------|
| **Lost update no saldo:** a aplicação calcula a nova quantidade e grava o valor absoluto (`SET quantity = $1`). Duas confirmações simultâneas (dois membros da casa) podem sobrescrever uma à outra | `ProductRepository.setQuantity` e `applyIntake` | Resolvido na Etapa 4: `PrismaStockLedger` trava os produtos e grava a variação relativa, inclusive nas confirmações ([spec 011](./specs/011-confirmacao-idempotente/spec.md)) |
| `updated_at` mantido à mão em cada `UPDATE` | Repositórios | Trigger `set_updated_at` criada na spec 003 |
| `media_url` guardava o caminho da foto do cupom | `stock_intakes.media_url` | Coluna removida na spec 011, num deploy posterior ao que parou de usá-la |
| Sem histórico de schema | `database.sql` | Prisma Migrate com `0_baseline` criado na spec 003 |
| Efeitos da confirmação acoplados (estoque + financeiro + lista no mesmo serviço) | `IntakeConfirmService` (removido) | Resolvido na Etapa 5 com o outbox ([spec 012](./specs/012-outbox/spec.md)) |

## Estado alvo

### Prisma e migrations

- **Baseline:** `prisma db pull` gera o `schema.prisma` a partir do banco atual; uma migration `0_baseline` com o DDL existente é marcada como aplicada (`prisma migrate resolve --applied`) no banco de uso diário. Nada é recriado.
- **Daí em diante:** toda mudança de schema é uma migration versionada em `apps/api/prisma/migrations/`, revisada no PR e aplicada no deploy com `prisma migrate deploy`.
- **Nomes:** tabelas e colunas continuam em `snake_case` no banco; modelos Prisma em `PascalCase`/`camelCase` com `@@map`/`@map`.
- Mudanças que quebram a versão anterior da API seguem **expand/contract**: primeiro adiciona, migra o uso e só depois remove o antigo, para que a reversão do deploy continue possível.
- **SQL direto** (`$queryRaw` tipado) onde o Prisma não ajuda: busca com `pg_trgm`, consultas agregadas do financeiro/painel, atualizações atômicas de saldo.
- **Catálogos** passam a ser populados por seed idempotente (`prisma db seed`), não no boot da API. Os modelos se chamam `ProductCategoryOption`, `StockUnitOption` e `BrazilianState`.
- **O que fica só no SQL:** constraints `CHECK`, triggers e views não aparecem no `schema.prisma`. Revise toda migration gerada.

### Novas estruturas planejadas

| Estrutura | Para quê | Etapa |
|-----------|----------|-------|
| Trigger `set_updated_at()` | `updated_at` automático em todas as tabelas que têm a coluna (criada) | 2 |
| `idempotency_keys` (`user_id`, `key`, `request_hash`, `status_code`, `response`, `created_at`, `expires_at`) | Repetir a resposta de `confirm` para a mesma `Idempotency-Key`; expira em 24 h (criada) | 4 |
| `stock_balance_audits` e trigger de auditoria em `products.quantity` | Registro imutável de quem alterou o saldo e quando (criada) | 4 |
| `outbox_events` (`id`, `type`, `user_id`, `payload`, `occurred_at`, `available_at`, `attempts`, `processed_at`, `failed_at`, `last_error`, `trace_parent`) | Eventos gravados na mesma transação da escrita (criada) | 5 |
| `processed_events` (`event_id`, `consumer`) | Consumidor idempotente: não processa o mesmo evento duas vezes (criada) | 5 |
| Views do financeiro (`v_monthly_spend_by_category`…) | Leitura agregada (CQRS nível 2); materializada só se ficar lenta (criadas) | 5 |

### Transações e concorrência

| Operação | Estratégia |
|----------|------------|
| Confirmar entrada/baixa | Uma transação, com locks na ordem chave → rascunho → nomes do catálogo → produtos por id. Saldo com atualização atômica relativa; evento gravado no outbox na mesma transação |
| Confirmar duas vezes o mesmo rascunho | Lock do rascunho + `Idempotency-Key` + transição de estado `draft → confirmed` condicionada (`WHERE status = 'draft'`) |
| Alterar a lista de compras | Lock da linha em `shopping_lists` (`FOR NO KEY UPDATE`); criação com `ON CONFLICT DO NOTHING` sobre os índices únicos de lista ativa |
| Editar o mesmo produto em dois aparelhos | Versão otimista (`version` incrementada; `409 Conflict` em divergência) se o problema aparecer |
| Nível de isolamento | `READ COMMITTED` (padrão); exceções documentadas no design da spec |

### Índices

Manter os atuais (incluindo os parciais de estoque baixo/zerado e os de trigram para busca). Todo índice novo é justificado no `design.md` pela consulta que atende; verificar com `EXPLAIN ANALYZE` quando houver dúvida.

## Neon

Projeto `estoque-inteligente` (AWS US West 2, Oregon — mesma região da API no Render), Postgres 17, banco `estoque_inteligente`.

| Branch | Uso |
|--------|-----|
| `production` | Banco de uso diário (produção pessoal); branch padrão do Neon |
| `dev` | Desenvolvimento manual; pode ser recriado a partir de `production` a qualquer momento |
| Efêmeras | Teste de uma migration arriscada com dados reais, apagadas em seguida |

- Testes automatizados (local e CI) usam **Postgres em container**, não o Neon.
- O banco começou vazio na Etapa 0, criado com `database.sql`: o Postgres antigo do Render já tinha expirado.
- Conexão com `sslmode=verify-full`; a API usa a URL com pooler do Neon. No Windows, o `psql` não valida esse certificado sem configuração extra; para tarefas administrativas, usar o Node com `pg`.
- O banco dorme quando ocioso; nenhum health check da API consulta o banco (para não mantê-lo acordado).
- Backup: o histórico de restauração do plano gratuito é curto; antes de migrations destrutivas, criar uma branch de segurança.
