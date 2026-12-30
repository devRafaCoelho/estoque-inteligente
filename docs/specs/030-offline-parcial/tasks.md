# 030 — Tasks: Offline parcial

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-244 |
| CA-02 | EI-244, EI-247 |
| CA-03 | EI-245, EI-246 |
| CA-04 | EI-245, EI-247, EI-248 |
| CA-05 | EI-245, EI-246, EI-247 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-244-partial-offline` | EI-244, EI-245, EI-246, EI-247, EI-248 | [#110](https://github.com/devRafaCoelho/estoque-inteligente/pull/110) |

---

## Implementação

- [x] **EI-244. Detectar conexão e guardar leituras**
  - **Atende:** CA-01, CA-02 (RF-01, RN-03, RF-02)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** Leituras falham sem rede.
  - **Onde:** `platform/network/` e `shared/offline/`
  - **Fix:** Criar o estado de conexão e o cache.
  - **Precedente:** —
  - **Conceito:** Cache HTTP — `06-api-rest.md` §9
  - **Aceite:** Cópia usada sem rede.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/offline/offline.spec.ts` (criar) + cenários:
    1. Dado dados carregados antes então a última cópia da mesma pessoa é devolvida
  - **Done:** Estado de conexão em `platform/network/` e cache em `shared/offline/read-cache.ts`.
  - **Resultado:** pass — Os testes de `offline.spec.ts` passaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** A prioridade para a rede evita servir dados velhos quando há conexão.

- [x] **EI-245. Criar a fila de baixas**
  - **Atende:** CA-03, CA-04, CA-05 (RF-03, RN-01, RF-04, RN-02, RF-05)
  - **Camada:** web
  - **Depende de:** EI-244
  - **Problema:** Não há onde guardar baixas offline.
  - **Onde:** `shared/offline/`
  - **Fix:** Implementar rascunho local, fila e sincronização.
  - **Precedente:** —
  - **Conceito:** Idempotência — `06-api-rest.md` §3
  - **Aceite:** Sincronização idempotente.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/offline/offline.spec.ts` (alterar) + cenários:
    1. Dado um rascunho local então entra na fila
  - **Done:** Rascunhos locais e fila em `shared/offline/stock-out-queue.ts`.
  - **Resultado:** pass — Os testes de `offline.spec.ts` passaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Gravar o id do rascunho antes de confirmar torna a repetição segura.

- [x] **EI-246. Ligar a fila às telas**
  - **Atende:** CA-03, CA-05 (RF-03, RN-01, RF-05)
  - **Camada:** web
  - **Depende de:** EI-245
  - **Problema:** As telas dependem da API.
  - **Onde:** `StockOutPage`, `StockOutPreviewPage` e `useStockDraft`
  - **Fix:** Adicionar seleção offline e usar a fila.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Baixa offline registrada.
  - **Validação:** browser
  - **Teste:** Fluxo no navegador + cenários:
    1. Dado um rascunho local então entra na fila
  - **Done:** Seleção de produtos sem conexão e preview ligado à fila.
  - **Resultado:** pass — No navegador, baixas offline foram registradas pela tela de baixa e pelo detalhe do produto. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-247. Mostrar o aviso e as pendências**
  - **Atende:** CA-02, CA-04, CA-05 (RF-02, RF-04, RN-02, RF-05)
  - **Camada:** web
  - **Depende de:** EI-246
  - **Problema:** A pessoa não sabe o estado da conexão.
  - **Onde:** `app/layout/`
  - **Fix:** Criar o painel de conexão e sincronização.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Aviso e sincronização visíveis.
  - **Validação:** browser
  - **Teste:** Fluxo no navegador + cenários:
    1. Dado a perda de conexão então o estado offline é publicado
  - **Done:** Painel `OfflineStatus` e sincronização automática.
  - **Resultado:** pass — No navegador, uma resposta perdida foi repetida com a mesma chave e aplicada uma vez. Recusas foram revisadas e pendências descartadas. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-248. Encerrar a Etapa 11**
  - **Atende:** CA-04 (RF-04, RN-02)
  - **Camada:** docs
  - **Depende de:** EI-247
  - **Problema:** A documentação está desatualizada.
  - **Onde:** `docs/`
  - **Fix:** Atualizar status, arquitetura, roadmap e aprendizado.
  - **Precedente:** EI-243.
  - **Conceito:** —
  - **Aceite:** Etapa 11 concluída.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos + cenários:
    1. Dado uma resposta perdida na confirmação então repete o mesmo rascunho, corpo e chave
  - **Done:** Documentação atualizada.
  - **Resultado:** pass — Leitura dos documentos confirmou o encerramento. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Um PR para código e encerramento** — a etapa é pequena.

## Fora de escopo
- Outras escritas offline, como entradas e edição da lista.

## Follow-ups
- —
