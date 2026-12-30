# 015 — Tasks: Painel com consultas dedicadas

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-174 |
| CA-02 | EI-174 |
| CA-03 | EI-174 |
| CA-04 | EI-174 |
| CA-05 | EI-175 |
| CA-06 | EI-174 |
| CA-07 | EI-173, EI-175, EI-177 |
| CA-08 | EI-176, EI-177 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-173-dashboard` | EI-173, EI-174, EI-175 | [#84](https://github.com/devRafaCoelho/estoque-inteligente/pull/84) |
| `docs/ei-176-close-stage-5` | EI-176, EI-177 | *(execução)* |

---

## Painel

- [x] **EI-173. Definir o contrato do painel**
  - **Atende:** CA-07 (RF-05)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Falta o schema do painel.
  - **Onde:** `packages/contracts/src/dashboard.ts` (novo).
  - **Fix:** Criar `DashboardStatsResponse`.
  - **Precedente:** `packages/contracts/src/product.ts`.
  - **Conceito:** —
  - **Aceite:** A resposta legada é aceita.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/dashboard.spec.ts` (criar) + cenários:
    1. Dado um painel vazio então é aceito.
  - **Done:** `DashboardStatsResponse` em `packages/contracts/src/dashboard.ts`.
  - **Resultado:** pass — `pnpm --filter @estoque/contracts test`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-174. Consultar o resumo do painel**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-06 (RF-01 a RF-03)
  - **Camada:** api
  - **Depende de:** EI-173
  - **Problema:** O legado conta produtos na aplicação.
  - **Onde:** `apps/api/src/modules/dashboard/dashboard-stats.query.ts` (novo).
  - **Fix:** Agregar no banco com comandos fixos.
  - **Precedente:** `apps/api/src/modules/finance/queries/finance.queries.ts`.
  - **Conceito:** CQRS — `04-arquitetura.md` §5; N+1 — `07-banco-de-dados.md` §4
  - **Aceite:** Contagens iguais às do catálogo.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/dashboard/dashboard-stats.query.int.spec.ts` (criar) + cenários:
    1. Dado produtos variados então as contagens batem.
  - **Done:** `DashboardStatsQuery` com três comandos SQL fixos.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts dashboard-stats.query` (5 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** CQRS: `DashboardStatsQuery` devolve o formato da tela sem passar por domínio. N+1: contagens com `COUNT(*) FILTER` e total de alertas com `COUNT(*) OVER ()`.

- [x] **EI-175. Migrar a rota do painel**
  - **Atende:** CA-05, CA-07 (RF-04, RF-05)
  - **Camada:** api
  - **Depende de:** EI-174
  - **Problema:** A rota segue no legado.
  - **Onde:** `apps/api/src/modules/dashboard/` e `legacy-bridge/compat/` (alterar).
  - **Fix:** Expor a rota com reavaliação prévia e remover a legada.
  - **Precedente:** `modules/catalog/products.controller.ts`.
  - **Conceito:** —
  - **Aceite:** Falha na reavaliação não derruba o painel.
  - **Validação:** contract
  - **Teste:** `apps/api/test/dashboard.int.spec.ts` (criar) + cenários:
    1. Dado reavaliação falha então 200.
  - **Done:** `GET /api/dashboard/stats` no Nest, com `DashboardAlertsRefresh` ligado ao monitor legado; rota legada removida.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts test/dashboard` (3 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Encerramento

- [x] **EI-176. Validar a etapa no navegador**
  - **Atende:** CA-08 (RN-01)
  - **Camada:** web
  - **Depende de:** EI-175
  - **Problema:** É preciso confirmar que o web legado funciona sem mudanças.
  - **Onde:** `apps/web` local.
  - **Fix:** Percorrer painel, entrada com preço, financeiro, lista e link público.
  - **Precedente:** EI-150.
  - **Conceito:** —
  - **Aceite:** Os fluxos funcionam. Também cobre 013 CA-12 e 014 CA-17.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador:
    1. Dado uma entrada com preço então o gasto aparece no financeiro e o item sai da lista.
  - **Done:** Roteiro percorrido no web local sem alterar `apps/web`.
  - **Resultado:** pass — Painel com contagens, alertas e produto crítico; lista gerada, item adicionado por texto, estimativa de R$ 20 e modo Lista mantido; link público aberto e item marcado; entrada de 3 × R$ 10 confirmada, com R$ 30 no financeiro e o item comprado fora da lista; remoção de item funcionando. Nenhuma resposta de erro no log da API. Gate: `pnpm verify` passou.
  - **Achados:** Dois defeitos anteriores à etapa: a lista compartilhada mostra "(undefined sem preço)" em estimativas parciais, e duas aberturas simultâneas do painel podem duplicar um alerta no monitor legado.
  - **Aprendizado:** —

- [x] **EI-177. Encerrar a Etapa 5**
  - **Atende:** CA-07, CA-08 (RF-05)
  - **Camada:** api
  - **Depende de:** EI-176
  - **Problema:** A documentação precisa refletir o fim da etapa.
  - **Onde:** `docs/`, `AGENTS.md` e `apps/api/README.md` (alterar).
  - **Fix:** Atualizar status, arquitetura, banco, roadmap e aprendizado.
  - **Precedente:** EI-151.
  - **Conceito:** —
  - **Aceite:** Etapa 5 consta como concluída.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos:
    1. Dado os documentos então a Etapa 5 consta como concluída.
  - **Done:** `docs/00`, `02`, `03`, `05` e `06`, `AGENTS.md` e `apps/api/README.md` atualizados.
  - **Resultado:** pass — Leitura dos documentos: a Etapa 5 consta como encerrada e a Etapa 6 como próxima. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Validação de navegador única** para as specs da etapa.

## Fora de escopo
- Novos indicadores — fora da spec.

## Follow-ups
- [>] **Decidir se o agendador substitui `DashboardAlertsRefresh`** — Etapa 6 (origem EI-175).
