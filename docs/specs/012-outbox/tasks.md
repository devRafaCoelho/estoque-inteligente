# 012 — Tasks: Outbox de eventos

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-152, EI-153, EI-156, EI-158 |
| CA-02 | EI-152, EI-156 |
| CA-03 | EI-156, EI-158 |
| CA-04 | EI-156, EI-158 |
| CA-05 | EI-158 |
| CA-06 | EI-154 |
| CA-07 | EI-154 |
| CA-08 | EI-154, EI-155 |
| CA-09 | EI-154 |
| CA-10 | EI-155, EI-158 |
| CA-11 | EI-153, EI-154 |
| CA-12 | EI-154 |
| CA-13 | EI-157 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-152-outbox` | EI-152, EI-153, EI-154, EI-155 | [#78](https://github.com/devRafaCoelho/estoque-inteligente/pull/78) |
| `feat/ei-156-inventory-events` | EI-156, EI-157, EI-158 | [#79](https://github.com/devRafaCoelho/estoque-inteligente/pull/79) |

---

## Outbox

- [x] **EI-152. Definir o formato público dos eventos**
  - **Atende:** CA-01, CA-02 (RF-01, RF-02)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Os eventos do domínio de `inventory` não podem ser importados por outros módulos.
  - **Onde:** `apps/api/src/shared/outbox/events.ts` (novo).
  - **Fix:** Declarar com Zod `IntakeConfirmed` e `StockOutConfirmed` serializáveis, com centavos inteiros e datas ISO.
  - **Precedente:** `packages/contracts/src/intake.ts`.
  - **Conceito:** Eventos de domínio — `04-arquitetura.md` §7
  - **Aceite:** Eventos válidos são aceitos e inválidos recusados.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/outbox/events.spec.ts` (criar) + cenários:
    1. Dado um evento válido então é aceito.
    2. Dado valor fracionado em centavos então é recusado.
  - **Done:** Schemas Zod dos dois eventos em `shared/outbox/events.ts`.
  - **Resultado:** pass — `vitest run src/shared/outbox` (3 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Eventos de domínio: `events.ts` separa o fato interno de `inventory` do formato público, para que outros módulos consumam sem importar o domínio alheio.

- [x] **EI-153. Gravar eventos na transação corrente**
  - **Atende:** CA-01, CA-11 (RF-01, RN-01, RN-07)
  - **Camada:** api
  - **Depende de:** EI-152
  - **Problema:** Não existe onde guardar eventos junto com a escrita.
  - **Onde:** `apps/api/prisma/migrations/`, `schema.prisma`, `apps/api/src/shared/outbox/outbox.ts` (novo), `transaction-runner.ts` e `account-deletion.service.ts` (alterar).
  - **Fix:** Criar `outbox_events` e `processed_events`, `Outbox.add` exigindo transação, `TransactionRunner.afterCommit` e a limpeza na exclusão de conta.
  - **Precedente:** `shared/idempotency/idempotency.store.ts`.
  - **Conceito:** Outbox — `07-banco-de-dados.md` §3
  - **Aceite:** O evento acompanha o destino da transação.
  - **Validação:** integration
  - **Teste:** `apps/api/src/shared/outbox/outbox.int.spec.ts` (criar) + cenários:
    1. Dado rollback então não há evento nem aviso.
    2. Dado exclusão de conta então só os entregues somem.
  - **Done:** Migration `add_outbox`, `Outbox.add`, `TransactionRunner.afterCommit` e limpeza na exclusão de conta.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts outbox`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Outbox: `Outbox.add` usa o cliente da transação corrente e recusa chamadas fora dela, então estoque e evento são gravados ou desfeitos juntos.

- [x] **EI-154. Entregar eventos uma vez por consumidor**
  - **Atende:** CA-06, CA-07, CA-08, CA-09, CA-11, CA-12 (RF-03, RF-06, RF-07)
  - **Camada:** api
  - **Depende de:** EI-153
  - **Problema:** Falta quem entregue os eventos com segurança.
  - **Onde:** `apps/api/src/shared/outbox/event-consumers.ts` e `outbox-dispatcher.ts` (novos).
  - **Fix:** Reservar com `SKIP LOCKED`, entregar cada consumidor com `processed_events`, aplicar espera crescente, limite de tentativas e limpeza.
  - **Precedente:** `shared/idempotency/idempotency.store.ts`.
  - **Conceito:** Idempotência — `06-api-rest.md` §3; Transações, concorrência e índices — `07-banco-de-dados.md` §5
  - **Aceite:** Efeitos não se perdem nem se repetem.
  - **Validação:** integration
  - **Teste:** `apps/api/src/shared/outbox/outbox.int.spec.ts` (estender) + cenários:
    1. Dado um consumidor falho então só ele é retentado.
    2. Dado dois despachantes então cada efeito ocorre uma vez.
  - **Done:** `EventConsumers` e `OutboxDispatcher` com reserva, novas tentativas, limite e limpeza.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts outbox` (6 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Idempotência: `processed_events` é gravado na mesma transação do efeito. Concorrência: `FOR UPDATE SKIP LOCKED` divide o trabalho entre despachantes, e os índices parciais cobrem só as linhas pendentes ou entregues.

- [x] **EI-155. Acionar o worker sob demanda**
  - **Atende:** CA-08, CA-10 (RNF-01, RNF-02, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-154
  - **Problema:** A entrega precisa acontecer sozinha sem manter o banco acordado.
  - **Onde:** `apps/api/src/shared/outbox/outbox-worker.ts`, `outbox.module.ts` (novos), `config.ts` e `app.module.ts` (alterar).
  - **Fix:** Rodar na subida e após commit, agendar só quando houver pendência e parar no desligamento.
  - **Precedente:** `shared/idempotency/idempotency.module.ts`.
  - **Conceito:** Outbox — `07-banco-de-dados.md` §3
  - **Aceite:** Sem pendências não há timer.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/outbox/outbox-worker.spec.ts` (criar) + cenários:
    1. Dado um aviso então a entrega roda.
    2. Dado nenhuma pendência então nada fica agendado.
  - **Done:** `OutboxWorker` e `OutboxModule` global.
  - **Resultado:** pass — `vitest run src/shared/outbox` (4 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Outbox: o worker acorda após o commit e só agenda outra rodada quando há pendência, o que deixa o banco dormir.

---

## Publicação pelo estoque

- [x] **EI-156. Publicar os eventos de confirmação e dos atalhos**
  - **Atende:** CA-01, CA-02, CA-03, CA-04 (RF-01, RF-02, RN-02, RN-05)
  - **Camada:** api
  - **Depende de:** EI-155
  - **Problema:** `inventory` ainda chama gasto e alertas diretamente.
  - **Onde:** `apps/api/src/modules/inventory/application/`, `domain/events.ts`, `adapters/out/outbox-event-publisher.ts`, `inventory.module.ts` e `legacy-bridge/compat/`.
  - **Fix:** Trocar `PurchaseRecorder` e `StockAlerts` por `EventPublisher`, reservar o id do gasto e converter as implementações transitórias em consumidores.
  - **Precedente:** `adapters/out/shared-idempotency-guard.ts`.
  - **Conceito:** Eventos de domínio — `04-arquitetura.md` §7
  - **Aceite:** Os casos de uso só publicam eventos.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/inventory/application/use-cases/*.spec.ts` (estender) + cenários:
    1. Dado uma confirmação então um evento é publicado.
    2. Dado repetição com a mesma chave então nada novo é publicado.
  - **Done:** `EventPublisher` e `OutboxEventPublisher` substituem `PurchaseRecorder` e `StockAlerts`; gasto e alertas viraram consumidores transitórios.
  - **Resultado:** pass — `vitest run src/modules/inventory`. Gate: `pnpm verify` passou.
  - **Achados:** Os testes unitários de falha nos alertas saíram porque a falha deixou de existir no caso de uso; o comportamento continua coberto nos testes de integração. O consumidor de gasto aceita produto apagado antes da entrega.
  - **Aprendizado:** Eventos de domínio: os casos de uso só publicam o fato, e `OutboxEventPublisher` o traduz para o contrato público. Novos efeitos não exigem mudar `inventory`.

- [x] **EI-157. Isolar `inventory` dos consumidores no lint**
  - **Atende:** CA-13 (RNF-06)
  - **Camada:** api
  - **Depende de:** EI-156
  - **Problema:** Nada impede `inventory` de importar um serviço de `finance` ou `shopping`.
  - **Onde:** `.dependency-cruiser.cjs`, `tools/arch-rules.test.mjs` e `tools/arch-fixtures/` (alterar).
  - **Fix:** Adicionar a regra `inventory-no-consumers` com exemplos inválidos.
  - **Precedente:** regra `no-cross-module`.
  - **Conceito:** Monolito modular — `04-arquitetura.md` §7
  - **Aceite:** O import proibido é apontado.
  - **Validação:** unit
  - **Teste:** `tools/arch-rules.test.mjs` (estender) + cenários:
    1. Dado o import proibido então a regra acusa.
  - **Done:** Regra `inventory-no-consumers` com exemplos inválidos.
  - **Resultado:** pass — `node --test tools/arch-rules.test.mjs`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Monolito modular: a regra impede até o import de serviços públicos dos consumidores, mantendo a dependência num só sentido.

- [x] **EI-158. Provar os efeitos entregues no processo único**
  - **Atende:** CA-01, CA-03, CA-04, CA-05, CA-10 (RF-04, RF-05)
  - **Camada:** api
  - **Depende de:** EI-157
  - **Problema:** Os testes de contrato esperavam efeitos imediatos.
  - **Onde:** `apps/api/test/outbox.int.spec.ts` (novo), `apps/api/test/confirm-*.int.spec.ts`, `quick-stock-out.int.spec.ts` e `docs/` (alterar).
  - **Fix:** Cobrir a entrega ponta a ponta, inclusive com o worker automático, e documentar o outbox.
  - **Precedente:** `apps/api/test/confirm-intake.int.spec.ts`.
  - **Conceito:** —
  - **Aceite:** Gasto e alertas chegam pelo outbox.
  - **Validação:** contract
  - **Teste:** `apps/api/test/outbox.int.spec.ts` (criar) + cenários:
    1. Dado o worker automático então o gasto aparece em até 5 s.
  - **Done:** `test/outbox.int.spec.ts`, `app.deliver()` e documentação do outbox.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts outbox confirm- quick-stock-out` (33 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Publicação e troca dos consumidores no mesmo PR** — separar deixaria a `main` sem gasto ou sem alertas.
2. **Worker automático desligado em teste** — os testes de contrato ficam determinísticos; um teste próprio inicia o worker explicitamente.

## Fora de escopo
- Módulos `finance` e `shopping` — specs 013 e 014.
- Alertas do catálogo — Etapa 6.

## Follow-ups
- [>] **Reprocessar eventos falhos e medir o atraso do outbox** — Etapa 8 (origem EI-154).
