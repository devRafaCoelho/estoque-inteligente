# 016 — Tasks: Módulo de notificações

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-178, EI-183 |
| CA-02 | EI-183 |
| CA-03 | EI-179, EI-180 |
| CA-04 | EI-179, EI-180 |
| CA-05 | EI-178, EI-183 |
| CA-06 | EI-179, EI-180 |
| CA-07 | EI-179, EI-180, EI-185 |
| CA-08 | EI-181, EI-182 |
| CA-09 | EI-182, EI-183 |
| CA-10 | EI-184, EI-185 |
| CA-11 | EI-186 |
| CA-12 | EI-181, EI-185 |
| CA-13 | EI-178, EI-183 |
| CA-14 | EI-182, EI-183 |
| CA-15 | EI-197 (spec 018) |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-178-notifications-foundation` | EI-178, EI-179, EI-180 | [#87](https://github.com/devRafaCoelho/estoque-inteligente/pull/87) |
| `feat/ei-181-notifications-routes` | EI-181, EI-182, EI-183 | [#88](https://github.com/devRafaCoelho/estoque-inteligente/pull/88) |
| `feat/ei-184-notification-jobs` | EI-184, EI-185, EI-186 | [#89](https://github.com/devRafaCoelho/estoque-inteligente/pull/89) |

---

## Fundação

- [x] **EI-178. Definir os contratos de notificações**
  - **Atende:** CA-01, CA-05, CA-13 (RF-01, RF-04)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Faltam os schemas de notificações e push.
  - **Onde:** `packages/contracts/src/notification.ts` (novo).
  - **Fix:** Criar os schemas de entrada e saída.
  - **Precedente:** `packages/contracts/src/product.ts`.
  - **Conceito:** —
  - **Aceite:** Corpos do web legado são aceitos e endereços inseguros recusados.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/notification.spec.ts` (criar) + cenários:
    1. Dado um endereço HTTP então é recusado.
  - **Done:** Schemas de listagem, leitura e push em `notification.ts`; endereços de push limitados a HTTPS em domínio público.
  - **Resultado:** pass — `pnpm --filter @estoque/contracts exec vitest run src/notification.spec.ts`: 10 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-179. Modelar as regras de alertas e lembretes**
  - **Atende:** CA-03, CA-04, CA-06, CA-07 (RF-02, RF-03, RF-05)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** As regras estão espalhadas no legado.
  - **Onde:** `apps/api/src/modules/notifications/domain/` (novo).
  - **Fix:** Implementar `planAlerts`, `QuietHours` e a seleção do digest.
  - **Precedente:** `modules/inventory/domain/`.
  - **Conceito:** Hexagonal de saída — `04-arquitetura.md` §4
  - **Aceite:** Regras testadas sem banco.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/notifications/domain/alerts.spec.ts` (criar) + cenários:
    1. Dado alerta há menos de 72 h então não repete.
  - **Done:** `planAlerts`, `QuietHours`, `NudgeWindow` e `selectDigest` em `domain/`.
  - **Resultado:** pass — `vitest run src/modules/notifications/domain/alerts.spec.ts`: 13 testes. Gate: `pnpm verify` passou.
  - **Achados:** Títulos longos são encurtados para caber nos 200 caracteres da coluna.
  - **Aprendizado:** As regras recebem um retrato do estoque e devolvem os alertas, sem conhecer banco nem canais.

- [x] **EI-180. Implementar casos de uso e canais**
  - **Atende:** CA-03, CA-04, CA-06, CA-07 (RF-02 a RF-05)
  - **Camada:** api
  - **Depende de:** EI-179
  - **Problema:** Falta orquestrar avaliação, push e digest.
  - **Onde:** `apps/api/src/modules/notifications/application/` e `adapters/out/channels/` (novos).
  - **Fix:** Criar portas, casos de uso e os três canais.
  - **Precedente:** `modules/inventory/application/`.
  - **Conceito:** Hexagonal de saída — `04-arquitetura.md` §4; Adapter — `04-arquitetura.md` §7
  - **Aceite:** Casos de uso passam com adapters em memória.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/notifications/application/notifications.spec.ts` (criar) + cenários:
    1. Dado horário silencioso então não há push.
  - **Done:** Portas, `Dispatcher`, casos de uso e os canais `InAppChannel`, `WebPushChannel` e `EmailChannel`.
  - **Resultado:** pass — `vitest run src/modules/notifications/application/notifications.spec.ts`: 11 testes; `vapid-push-gateway.spec.ts`: 2 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `NotificationChannel` unifica os canais; `VapidPushGateway` adapta a biblioteca `web-push` à porta `PushGateway`.

---

## API

- [x] **EI-181. Persistir notificações e ligar os outros módulos**
  - **Atende:** CA-08, CA-12 (RNF-01, RNF-02)
  - **Camada:** api
  - **Depende de:** EI-180
  - **Problema:** Faltam persistência e acesso a contas e estoque.
  - **Onde:** `apps/api/src/modules/notifications/adapters/out/` (novo), `AccountDirectoryService` e `InventoryDirectory` (alterar).
  - **Fix:** Criar repositórios com lock e gravação em lote e ampliar os serviços públicos.
  - **Precedente:** `modules/inventory/adapters/out/persistence/`.
  - **Conceito:** Concorrência — `07-banco-de-dados.md` §5
  - **Aceite:** Sem duplicatas e com comandos constantes.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/notifications/adapters/out/persistence/notifications.int.spec.ts` (criar) + cenários:
    1. Dado duas avaliações paralelas então um alerta.
  - **Done:** Repositórios Prisma com lock por pessoa e `INSERT` único; `AccountRecipients` e `InventoryStockSource`; novos métodos em `AccountDirectoryService` e `InventoryDirectory`.
  - **Resultado:** pass — `notifications.int.spec.ts` (persistência): 7 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `pg_advisory_xact_lock` serializa as avaliações da mesma pessoa, e a reserva do digest compara a data anterior em milissegundos para aceitar registros do legado.

- [x] **EI-182. Disparar alertas pelo outbox**
  - **Atende:** CA-08, CA-09, CA-14 (RF-06, RF-08)
  - **Camada:** api
  - **Depende de:** EI-181
  - **Problema:** Os gatilhos dependem de `legacy-bridge/compat/`.
  - **Onde:** `apps/api/src/modules/notifications/adapters/in/`, `modules/catalog/` e `app.module.ts` (alterar).
  - **Fix:** Publicar `CatalogChanged`, criar o consumidor e a fachada e remover `compat/`.
  - **Precedente:** `ShoppingSyncConsumer`.
  - **Conceito:** —
  - **Aceite:** Eventos geram alertas para a casa.
  - **Validação:** integration
  - **Teste:** `apps/api/test/notifications.int.spec.ts` (criar) + cenários:
    1. Dado uma baixa na casa então os membros recebem alerta.
  - **Done:** Evento `CatalogChanged`, `AlertsConsumer`, `NotificationsFacade` e `NotificationsDataModule`; `legacy-bridge/compat/` removido.
  - **Resultado:** pass — `test/notifications.int.spec.ts` e suíte `pnpm test:e2e`. Gate: `pnpm verify` passou.
  - **Achados:** `ShoppingSyncConsumer` passou a aceitar só os dois eventos de estoque.
  - **Aprendizado:** —

- [x] **EI-183. Migrar as rotas de notificações**
  - **Atende:** CA-01, CA-02, CA-05, CA-09, CA-13, CA-14 (RF-01, RF-04, RF-08)
  - **Camada:** api
  - **Depende de:** EI-182
  - **Problema:** As rotas seguem no legado.
  - **Onde:** `apps/api/src/modules/notifications/adapters/in/http/` (novo) e rotas legadas (remover).
  - **Fix:** Expor as sete rotas.
  - **Precedente:** `StockOutsController`.
  - **Conceito:** —
  - **Aceite:** Respostas dentro do contrato.
  - **Validação:** contract
  - **Teste:** `apps/api/test/notifications.int.spec.ts` (estender) + cenários:
    1. Dado notificação alheia então 404.
  - **Done:** Sete rotas em `NotificationsController`; rotas legadas removidas.
  - **Resultado:** pass — `test/notifications.int.spec.ts`: 9 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Jobs

- [x] **EI-184. Proteger os endpoints internos**
  - **Atende:** CA-10 (RNF-03)
  - **Camada:** api
  - **Depende de:** EI-183
  - **Problema:** Não há autenticação para jobs.
  - **Onde:** `apps/api/src/shared/internal-jobs/` (novo) e `shared/config/config.ts` (alterar).
  - **Fix:** Criar o guard com segredo e OIDC.
  - **Precedente:** `JwtAuthGuard`.
  - **Conceito:** Segurança de endpoints internos — `06-api-rest.md` §8
  - **Aceite:** Credenciais inválidas são recusadas.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/internal-jobs/internal-jobs.spec.ts` (criar) + cenários:
    1. Dado token de outro repositório então 401.
  - **Done:** `InternalJobsAuth` com segredo e OIDC do GitHub, acionado pelo guard global em controllers `@InternalJobs()`.
  - **Resultado:** pass — `internal-jobs.spec.ts`: 15 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** O guard global delega a checagem, então uma rota de job nunca fica aberta por esquecimento. O token OIDC é restrito ao id do repositório, ao workflow `jobs.yml` e à `main`.

- [x] **EI-185. Expor os jobs de monitor e digest**
  - **Atende:** CA-07, CA-10, CA-12 (RF-05, RF-07)
  - **Camada:** api
  - **Depende de:** EI-184
  - **Problema:** Monitor e digest não rodam em lote.
  - **Onde:** `apps/api/src/modules/notifications/adapters/in/http/notification-jobs.controller.ts` (novo).
  - **Fix:** Expor os dois jobs fora do OpenAPI.
  - **Precedente:** `NotificationsController`.
  - **Conceito:** Segurança de endpoints internos — `06-api-rest.md` §8
  - **Aceite:** Jobs processam as contas ativas.
  - **Validação:** contract
  - **Teste:** `apps/api/test/notification-jobs.int.spec.ts` (criar) + cenários:
    1. Dado credencial válida então alertas e digest.
  - **Done:** `POST /internal/jobs/stock-monitor` e `/internal/jobs/email-digest`, fora do OpenAPI.
  - **Resultado:** pass — `test/notification-jobs.int.spec.ts`: 3 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Sessões de usuário são recusadas nos jobs, e o segredo de job não abre rotas de usuário.

- [x] **EI-186. Agendar os jobs no GitHub Actions**
  - **Atende:** CA-11 (RF-07)
  - **Camada:** infra
  - **Depende de:** EI-185
  - **Problema:** Falta o agendador.
  - **Onde:** `.github/workflows/jobs.yml` e `tools/run-jobs.mjs` (novos).
  - **Fix:** Criar o workflow e o disparador.
  - **Precedente:** `.github/workflows/ci.yml`.
  - **Conceito:** —
  - **Aceite:** O disparador chama monitor e digest.
  - **Validação:** unit
  - **Teste:** `tools/run-jobs.test.mjs` (criar) + cenários:
    1. Dado uma API simulada então os dois jobs são chamados.
  - **Done:** `.github/workflows/jobs.yml` e `tools/run-jobs.mjs`; o id do repositório aceito vem na imagem Docker.
  - **Resultado:** pass — `node --test tools/run-jobs.test.mjs`: 4 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Rotas e troca das implementações transitórias no mesmo PR** — separar deixaria dois monitores ativos.
2. **Validação de navegador única** no fim da etapa (EI-197).

## Fora de escopo
- Envio real de e-mail — ADR-0018.

## Follow-ups
- —
