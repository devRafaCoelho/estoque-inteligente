# 013 — Tasks: Módulo financeiro

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-161 |
| CA-02 | EI-160, EI-162, EI-163 |
| CA-03 | EI-162, EI-163 |
| CA-04 | EI-160, EI-163 |
| CA-05 | EI-159, EI-160, EI-163 |
| CA-06 | EI-160, EI-163 |
| CA-07 | EI-162, EI-163 |
| CA-08 | EI-162 |
| CA-09 | EI-162 |
| CA-10 | EI-164 |
| CA-11 | EI-159, EI-163 |
| CA-12 | EI-164 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-159-finance-foundation` | EI-159, EI-160, EI-161, EI-162 | [#80](https://github.com/devRafaCoelho/estoque-inteligente/pull/80) |
| `feat/ei-163-finance-routes` | EI-163, EI-164 | [#81](https://github.com/devRafaCoelho/estoque-inteligente/pull/81) |

---

## Fundação

- [x] **EI-159. Definir os contratos do financeiro**
  - **Atende:** CA-05, CA-11 (RF-07)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Faltam os schemas das quatro rotas.
  - **Onde:** `packages/contracts/src/finance.ts` (novo).
  - **Fix:** Criar consultas tolerantes e respostas do financeiro.
  - **Precedente:** `packages/contracts/src/product.ts`.
  - **Conceito:** —
  - **Aceite:** As respostas do legado são aceitas.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/finance.spec.ts` (criar) + cenários:
    1. Dado uma resposta no formato legado então é aceita.
  - **Done:** Contratos em `packages/contracts/src/finance.ts`.
  - **Resultado:** pass — `pnpm --filter @estoque/contracts test`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-160. Calcular períodos, tendências e dicas**
  - **Atende:** CA-02, CA-04, CA-05, CA-06 (RF-02, RF-05, RN-04)
  - **Camada:** api
  - **Depende de:** EI-159
  - **Problema:** As regras de leitura estão só no legado.
  - **Onde:** `apps/api/src/modules/finance/queries/finance-period.ts` e `finance-tips.ts` (novos).
  - **Fix:** Portar meses em UTC, variação, projeção e dicas.
  - **Precedente:** `legacy/api/src/utils/financeTips.js`.
  - **Conceito:** —
  - **Aceite:** Mesmos resultados do legado.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/finance/queries/*.spec.ts` (criar) + cenários:
    1. Dado mês 13 então vale o mês corrente.
    2. Dado os cenários legados então as dicas coincidem.
  - **Done:** `finance-period.ts` e `finance-tips.ts`.
  - **Resultado:** pass — `vitest run src/modules/finance`. Gate: `pnpm verify` passou.
  - **Achados:** O limite do ano ficou em 9998, porque o fim de dezembro de 9999 sai do formato ISO de quatro dígitos.
  - **Aprendizado:** —

- [x] **EI-161. Criar o gasto a partir do evento**
  - **Atende:** CA-01 (RF-01, RN-02)
  - **Camada:** api
  - **Depende de:** EI-160
  - **Problema:** O gasto ainda depende do consumidor transitório.
  - **Onde:** `apps/api/src/modules/finance/purchase.consumer.ts`, `purchase.repository.ts`, `finance.module.ts` (novos).
  - **Fix:** Implementar o consumidor `finance.record-purchase` e remover `CompatPurchaseRecorder`.
  - **Precedente:** `legacy-bridge/compat/purchase-recorder.ts`.
  - **Conceito:** Eventos de domínio — `04-arquitetura.md` §7
  - **Aceite:** No máximo um gasto por entrada.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/finance/finance.int.spec.ts` (criar) + cenários:
    1. Dado entrega repetida então há um gasto.
  - **Done:** `PurchaseConsumer` e `PurchaseRepository` substituem `CompatPurchaseRecorder`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts finance`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Eventos de domínio: o consumidor mantém o nome `finance.record-purchase` e grava com `ON CONFLICT DO NOTHING`, então repetir a entrega não duplica o gasto.

- [x] **EI-162. Ler gastos por views**
  - **Atende:** CA-02, CA-03, CA-07, CA-08, CA-09 (RNF-01, RNF-02)
  - **Camada:** api
  - **Depende de:** EI-161
  - **Problema:** As agregações estão espalhadas em consultas do legado.
  - **Onde:** `apps/api/prisma/migrations/` e `apps/api/src/modules/finance/queries/finance.queries.ts`, `apps/api/src/modules/finance/finance-reader.ts` (novos).
  - **Fix:** Criar as três views e as consultas agregadas.
  - **Precedente:** `modules/catalog/product.repository.ts`.
  - **Conceito:** CQRS — `04-arquitetura.md` §5; Views — `07-banco-de-dados.md` §1; N+1 — `07-banco-de-dados.md` §4
  - **Aceite:** Totais corretos com número fixo de consultas.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/finance/finance.int.spec.ts` (estender) + cenários:
    1. Dado compra no limite do mês então cai no mês UTC certo.
  - **Done:** Três views, `FinanceQueries` e `FinanceReader`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts finance` (6 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** CQRS: a leitura fica em `queries/`, separada da gravação. Views: as agregações mensais em UTC moram no banco. N+1: cada rota usa um número fixo de consultas agregadas.

---

## API

- [x] **EI-163. Migrar as rotas do financeiro**
  - **Atende:** CA-02, CA-03, CA-04, CA-05, CA-06, CA-07, CA-11 (RF-07)
  - **Camada:** api
  - **Depende de:** EI-162
  - **Problema:** As rotas seguem no legado.
  - **Onde:** `apps/api/src/modules/finance/finance.controller.ts` (novo) e `legacy/api/src/` (alterar).
  - **Fix:** Expor as rotas e remover as legadas.
  - **Precedente:** `modules/catalog/products.controller.ts`.
  - **Conceito:** —
  - **Aceite:** Rotas atendidas pelo Nest.
  - **Validação:** contract
  - **Teste:** `apps/api/test/finance.int.spec.ts` (criar) + cenários:
    1. Dado cada rota então a resposta obedece ao contrato.
  - **Done:** `FinanceController` e remoção das rotas legadas.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts test/finance` (4 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-164. Ligar o assistente ao financeiro novo**
  - **Atende:** CA-10, CA-12 (RF-06)
  - **Camada:** api
  - **Depende de:** EI-163
  - **Problema:** O assistente legado usa `FinanceService`.
  - **Onde:** `apps/api/src/legacy-bridge/chat-queries.ts`, `legacy/api/src/services/ChatQueriesBridge.js` (novos) e `docs/`.
  - **Fix:** Registrar a ponte de leitura, remover o código legado restante e documentar.
  - **Precedente:** `legacy-bridge/intake-drafts.ts`.
  - **Conceito:** —
  - **Aceite:** O assistente responde com o total do mês.
  - **Validação:** contract
  - **Teste:** `apps/api/test/finance.int.spec.ts` (estender) + cenários:
    1. Dado uma pergunta sobre gastos então vem o total.
  - **Done:** Ponte `chat-queries.ts` / `ChatQueriesBridge.js`, remoção do código legado e documentação.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts test/finance`; CA-12 validado em EI-176. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Rotas e ponte no mesmo PR** — o código legado só pode sair quando o assistente tiver substituto.
2. **Navegador no fim da etapa** — CA-12 é validado em EI-176.

## Fora de escopo
- Lançamento manual de gastos — fora da spec.

## Follow-ups
- [>] **Remover a ponte de leitura do assistente** — Etapa 6 (origem EI-164).
