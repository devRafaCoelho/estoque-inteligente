# 034 — Tasks: Hub do produto

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-258 |
| CA-02 | EI-257, EI-258 |
| CA-03 | EI-257, EI-258 |
| CA-04 | EI-257, EI-258 |
| CA-05 | EI-258 |
| CA-06 | EI-258 |
| CA-07 | EI-258 |
| CA-08 | EI-258 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-257, EI-258 | *(execução)* |

---

## Web

- [x] **EI-257. Planejar reposição a partir do produto**
  - **Atende:** CA-02, CA-03, CA-04 (RF-03, RF-04, RF-05, RN-01, RN-03)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** Falta um plano de entrada para repor um produto já existente.
  - **Onde:** `apps/web/src/features/catalog/lib/stockDrafts.ts`
  - **Fix:** `planRestock` monta intake com `productId` e quantidade.
  - **Precedente:** `planConsumption` e `planInitialIntake`
  - **Conceito:** Idempotência — `06-api-rest.md` §3
  - **Aceite:** O plano gera rascunho, sem gravar saldo.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/catalog/catalog.spec.ts` (estender) + cenários:
    1. Dado um produto então planRestock devolve intake com o mesmo id
  - **Done:** `planRestock` monta entrada com `productId`, sem gravar saldo.
  - **Resultado:** pass — `catalog.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Idempotência — `06-api-rest.md` §3 — a reposição só vira saldo depois do preview confirmado.

- [x] **EI-258. Hub e lista de estoque**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-05, CA-06, CA-07, CA-08 (RF-01 a RF-08, RN-02, RNF-01)
  - **Camada:** web
  - **Depende de:** EI-257
  - **Problema:** O detalhe ainda parece ficha de cadastro.
  - **Onde:** `ProductDetailPage.tsx`, `ProductListPage.tsx`, `ProductCard.tsx`
  - **Fix:** Quantidade em destaque; Usei, Acabou e Comprei mais; lista com título Estoque.
  - **Precedente:** `ConsumeProductDialog.tsx`
  - **Conceito:** Cache / offline — `06-api-rest.md` §9
  - **Aceite:** Hub abre preview; lista abre o hub.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado um produto então o hub mostra Usei, Acabou e Comprei mais
  - **Done:** Lista com título Estoque e hub com quantidade, Usei, Acabou e Comprei mais.
  - **Resultado:** pass — a lista abriu o hub. Comprei mais e Usei foram ao preview com o saldo ainda intacto; a confirmação atualizou o estoque. Acabou abriu o preview com a quantidade atual e foi cancelado sem gravar.
  - **Achados:** —
  - **Aprendizado:** Cache / offline — `06-api-rest.md` §9 — a consulta do estoque continua no cache quando a rede cai.

---

## Decisões tomadas
1. **Comprei mais usa createIntake com productId** — o contrato já aceita item casado.

## Fora de escopo
- Fila offline de entrada.

## Follow-ups
- —
