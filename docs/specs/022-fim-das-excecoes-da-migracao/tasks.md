# 022 — Tasks: Fim das exceções da migração

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-213 |
| CA-02 | EI-214 |
| CA-03 | EI-214 |
| CA-04 | EI-215 |
| CA-05 | EI-216 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-213-end-migration-exceptions` | EI-213, EI-214, EI-215 | [#97](https://github.com/devRafaCoelho/estoque-inteligente/pull/97) |
| `docs/ei-216-close-stage-7` | EI-216 | [#98](https://github.com/devRafaCoelho/estoque-inteligente/pull/98) |

---

## Implementação

- [x] **EI-213. Remover os campos legados dos erros**
  - **Atende:** CA-01 (RF-01)
  - **Camada:** api
  - **Depende de:** EI-212
  - **Problema:** Erros carregam campos duplicados.
  - **Onde:** `packages/contracts/src/problem-details.ts` e `apps/api/src/shared/errors/`.
  - **Fix:** Trocar `details` por extensões tipadas.
  - **Precedente:** `problem.ts`.
  - **Conceito:** Versionamento — `06-api-rest.md` §7
  - **Aceite:** Só RFC 9457.
  - **Validação:** contract
  - **Teste:** `apps/api/test/intake-nf.int.spec.ts` (alterar) + cenários:
    1. Dado um erro de nota fiscal então traz `code` e `fallback` no topo e não traz `error` nem `details`.
  - **Done:** `error` e `details` removidos; extensões tipadas no topo do Problem Details.
  - **Resultado:** pass — `intake-nf.int.spec.ts` e `problem-details.filter.spec.ts` passaram. Gate: `pnpm verify` passou.
  - **Achados:** `portalMessage`, `kind`, `used` e `day` ficaram fora das extensões previstas no ADR-0032.
  - **Aprendizado:** `readProblem` compara o corpo bruto com o contrato, então qualquer campo extra reprova os testes.

- [x] **EI-214. Remover escritas de saldo sem rascunho**
  - **Atende:** CA-02, CA-03 (RF-02, RF-03)
  - **Camada:** api
  - **Depende de:** EI-212
  - **Problema:** Catálogo e atalhos gravam saldo.
  - **Onde:** `apps/api/src/modules/catalog/` e `inventory/`.
  - **Fix:** Recusar `quantity` e remover os atalhos.
  - **Precedente:** `CreateStockOutDraft`.
  - **Conceito:** —
  - **Aceite:** Saldo só por rascunho.
  - **Validação:** contract
  - **Teste:** `apps/api/test/catalog-products.int.spec.ts` (alterar) + cenários:
    1. Dado um cadastro ou edição com `quantity` então recebe `422`.
  - **Done:** `quantity` recusado nas rotas de produto; atalhos, correção direta e anúncio do lote removidos.
  - **Resultado:** pass — `catalog-products.int.spec.ts` e `tools/api-flow.mjs` passaram. Gate: `pnpm verify` passou.
  - **Achados:** A reavaliação de alertas na leitura ainda pode avisar sobre um produto recém-criado enquanto o rascunho de entrada está aberto.
  - **Aprendizado:** Um campo `z.never().optional()` recusa a chave sem impedir o descarte das demais chaves desconhecidas.

- [x] **EI-215. Exigir `Idempotency-Key`**
  - **Atende:** CA-04 (RF-04)
  - **Camada:** api
  - **Depende de:** EI-214
  - **Problema:** A chave é opcional.
  - **Onde:** `apps/api/src/shared/idempotency/idempotency.http.ts`.
  - **Fix:** Recusar confirmação sem chave.
  - **Precedente:** `readIdempotencyKey`.
  - **Conceito:** Idempotência — `06-api-rest.md` §3
  - **Aceite:** Sem chave, `422`.
  - **Validação:** contract
  - **Teste:** `apps/api/test/confirm-intake.int.spec.ts` (alterar) + cenários:
    1. Dado uma confirmação sem chave então recebe `422` e o saldo não muda.
  - **Done:** `Idempotency-Key` obrigatório nas confirmações; o cliente de testes envia uma chave por padrão.
  - **Resultado:** pass — `confirm-intake.int.spec.ts` e `confirm-stock-out.int.spec.ts` passaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** A exigência fica em `readIdempotencyKey`, na borda HTTP.

---

## Encerramento

- [x] **EI-216. Encerrar a Etapa 7**
  - **Atende:** CA-05 (RF-05, RN-01, RNF-01)
  - **Camada:** web
  - **Depende de:** EI-215
  - **Problema:** A documentação precisa refletir o fim da etapa.
  - **Onde:** `docs/`, `AGENTS.md`, `.cursor/rules/` e READMEs.
  - **Fix:** Atualizar status, arquitetura, roadmap e aprendizado.
  - **Precedente:** EI-198.
  - **Conceito:** —
  - **Aceite:** Etapa 7 concluída.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos + cenários:
    1. Dado a documentação então a Etapa 7 consta como encerrada.
  - **Done:** Status, arquitetura, roadmap, aprendizado, regras e READMEs atualizados; regra do legado removida.
  - **Resultado:** pass — Documentos revisados. Gate: `pnpm verify` passou.
  - **Achados:** Os jobs agendados rodaram com sucesso em produção. A cota diária da Vercel atrasa a publicação da Etapa 7.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Mudanças da API num PR** — todas tocam os mesmos testes de fluxo.

## Fora de escopo
- Rascunho próprio de ajuste de saldo.

## Follow-ups
- —
