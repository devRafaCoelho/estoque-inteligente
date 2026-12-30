# 014 — Tasks: Módulo da lista de compras

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-167, EI-169 |
| CA-02 | EI-166, EI-169 |
| CA-03 | EI-166, EI-169 |
| CA-04 | EI-169 |
| CA-05 | EI-168, EI-169 |
| CA-06 | EI-166, EI-169 |
| CA-07 | EI-168, EI-170 |
| CA-08 | EI-170 |
| CA-09 | EI-170 |
| CA-10 | EI-171 |
| CA-11 | EI-171 |
| CA-12 | EI-167 |
| CA-13 | EI-167, EI-169 |
| CA-14 | EI-168 |
| CA-15 | EI-172 |
| CA-16 | EI-165, EI-172 |
| CA-17 | EI-172 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-165-shopping-foundation` | EI-165, EI-166, EI-167, EI-168 | [#82](https://github.com/devRafaCoelho/estoque-inteligente/pull/82) |
| `feat/ei-169-shopping-routes` | EI-169, EI-170, EI-171, EI-172 | [#83](https://github.com/devRafaCoelho/estoque-inteligente/pull/83) |

---

## Fundação

- [x] **EI-165. Definir os contratos da lista**
  - **Atende:** CA-16 (RF-10)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Faltam os schemas da lista e do compartilhamento.
  - **Onde:** `packages/contracts/src/shopping-list.ts` (novo).
  - **Fix:** Criar entradas e respostas, com a visão pública restrita.
  - **Precedente:** `packages/contracts/src/product.ts`.
  - **Conceito:** —
  - **Aceite:** Os corpos do web são aceitos.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/shopping-list.spec.ts` (criar) + cenários:
    1. Dado corpo sem texto nem nome então é recusado.
  - **Done:** Contratos em `packages/contracts/src/shopping-list.ts`.
  - **Resultado:** pass — `pnpm --filter @estoque/contracts test`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-166. Modelar sugestões, junção e estimativa**
  - **Atende:** CA-02, CA-03, CA-06 (RN-03, RN-05)
  - **Camada:** api
  - **Depende de:** EI-165
  - **Problema:** As regras estão fixas no serviço legado.
  - **Onde:** `apps/api/src/modules/shopping/suggestions/`, `list-items.ts`, `spend-estimate.ts` (novos).
  - **Fix:** Criar `SuggestionRule` com duas estratégias e portar junção e estimativa.
  - **Precedente:** `modules/account/oauth/`.
  - **Conceito:** Strategy — `04-arquitetura.md` §7
  - **Aceite:** Uma regra nova entra sem mudar o gerador.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/shopping/shopping-rules.spec.ts` (criar) + cenários:
    1. Dado produto zerado e baixo então as quantidades seguem a regra.
  - **Done:** `SuggestionRule`, `OutOfStockRule`, `LowStockRule`, `list-items.ts`, `list-sync.ts` e `spend-estimate.ts`.
  - **Resultado:** pass — `vitest run src/modules/shopping`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Strategy: cada regra implementa `SuggestionRule`, e `SuggestionGenerator` escolhe a de maior prioridade sem conhecer as regras concretas.

- [x] **EI-167. Persistir a lista e assumir os colaboradores**
  - **Atende:** CA-01, CA-12, CA-13 (RF-08, RNF-02, RNF-03)
  - **Camada:** api
  - **Depende de:** EI-166
  - **Problema:** Limpeza e transferência de listas são transitórias.
  - **Onde:** `apps/api/src/modules/shopping/shopping-list.repository.ts`, `shopping-data.module.ts` (novos).
  - **Fix:** Repositório com lock e lote; substituir as implementações transitórias.
  - **Precedente:** `inventory-ledger.module.ts`.
  - **Conceito:** N+1 — `07-banco-de-dados.md` §4; Transações, concorrência e índices — `07-banco-de-dados.md` §5
  - **Aceite:** Escritas concorrentes são serializadas.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/shopping/shopping-list.repository.int.spec.ts` (criar) + cenários:
    1. Dado criações paralelas então há uma lista.
  - **Done:** `ShoppingListRepository`, `ShoppingDataService` e `ShoppingDataModule` no lugar das implementações transitórias.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts shopping-list.repository` (4 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Concorrência: `lockActive` trava a linha da lista e a criação usa `ON CONFLICT DO NOTHING`. N+1: itens são criados e atualizados em lote.

- [x] **EI-168. Expor os serviços de que a lista precisa**
  - **Atende:** CA-05, CA-07, CA-14 (RNF-04)
  - **Camada:** api
  - **Depende de:** EI-167
  - **Problema:** Faltam leituras públicas em `catalog`, `account`, `household` e `inventory`.
  - **Onde:** `catalog-directory.service.ts`, `account-directory.service.ts`, `household-scope.resolver.ts` e `item-text-reader.ts`.
  - **Fix:** Acrescentar listagem de ativos, modo de exibição, verificação de dono e leitura de texto com recuo.
  - **Precedente:** `adapters/in/intake-drafts.facade.ts`.
  - **Conceito:** —
  - **Aceite:** Sem cota, o texto é lido por regras simples.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/inventory/adapters/in/item-text-reader.spec.ts` (criar) + cenários:
    1. Dado cota esgotada então usa o leitor heurístico.
  - **Done:** `listActive`, modo de exibição em `AccountDirectoryService`, `isOwner` e `ItemTextReader`.
  - **Resultado:** pass — `vitest run item-text-reader` e testes de integração dos diretórios. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## API

- [x] **EI-169. Migrar as rotas da lista**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-05, CA-06, CA-13 (RF-01 a RF-04)
  - **Camada:** api
  - **Depende de:** EI-168
  - **Problema:** As rotas da lista seguem no legado.
  - **Onde:** `apps/api/src/modules/shopping/shopping-list.service.ts`, `shopping-list.controller.ts` (novos).
  - **Fix:** Implementar serviço e controller.
  - **Precedente:** `modules/catalog/product.service.ts`.
  - **Conceito:** Camadas — `04-arquitetura.md` §3
  - **Aceite:** As oito rotas obedecem ao contrato.
  - **Validação:** contract
  - **Teste:** `apps/api/test/shopping.int.spec.ts` (criar) + cenários:
    1. Dado o fluxo completo então cada resposta obedece ao contrato.
  - **Done:** `ShoppingListService` e `ShoppingListController` com as oito rotas da lista.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts test/shopping` (16 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Camadas: o controller só valida e delega, `ShoppingListService` coordena a transação e `ShoppingListRepository` concentra o SQL. As regras puras ficam em `list-items.ts`.

- [x] **EI-170. Migrar o compartilhamento por link**
  - **Atende:** CA-07, CA-08, CA-09 (RF-05, RNF-01)
  - **Camada:** api
  - **Depende de:** EI-169
  - **Problema:** O compartilhamento segue no legado.
  - **Onde:** `apps/api/src/modules/shopping/shopping-share.*` (novos).
  - **Fix:** Implementar criação, listagem, revogação e acesso público.
  - **Precedente:** `legacy/api/src/services/ShoppingListShareService.js`.
  - **Conceito:** Segurança — `06-api-rest.md` §8
  - **Aceite:** Links antigos continuam válidos e o token não vaza.
  - **Validação:** contract
  - **Teste:** `apps/api/test/shopping-share.int.spec.ts` (criar) + cenários:
    1. Dado link revogado então 404.
  - **Done:** `ShoppingShareService`, `ShoppingShareRepository` e os controllers de compartilhamento. Links de contas excluídas ou sem acesso deixam de valer.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts test/shopping-share` (5 testes). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Segurança: o banco guarda só o SHA-256 do token, a visão pública usa um DTO restrito e `loggablePath` oculta o token nos logs e no campo `instance` dos erros.

- [x] **EI-171. Sincronizar a lista com os eventos**
  - **Atende:** CA-10, CA-11 (RF-06, RF-07)
  - **Camada:** api
  - **Depende de:** EI-170
  - **Problema:** A lista ignora entradas e baixas.
  - **Onde:** `apps/api/src/modules/shopping/shopping-sync.consumer.ts` (novo).
  - **Fix:** Consumir os dois eventos conforme RN-09 e RN-10.
  - **Precedente:** `apps/api/src/modules/finance/purchase.consumer.ts`.
  - **Conceito:** Eventos de domínio — `04-arquitetura.md` §7
  - **Aceite:** A lista reflete compras e baixas.
  - **Validação:** integration
  - **Teste:** `apps/api/test/shopping.int.spec.ts` (estender) + cenários:
    1. Dado entrada confirmada então o item sai.
  - **Done:** Consumidor `shopping.sync-list` em `shopping-sync.consumer.ts`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts test/shopping`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Eventos de domínio: a lista reage a `IntakeConfirmed` e `StockOutConfirmed` sem que `inventory` a conheça. Na baixa, o saldo atual é relido, então a ordem de entrega não importa.

- [x] **EI-172. Retirar a lista do legado**
  - **Atende:** CA-15, CA-16, CA-17 (RF-09, RF-10)
  - **Camada:** api
  - **Depende de:** EI-171
  - **Problema:** O assistente ainda depende do serviço legado.
  - **Onde:** `legacy/api/`, `legacy-bridge/chat-queries.ts` e `docs/` (alterar).
  - **Fix:** Ampliar a ponte, remover o código legado e documentar.
  - **Precedente:** EI-164.
  - **Conceito:** —
  - **Aceite:** Nenhuma rota da lista no legado.
  - **Validação:** contract
  - **Teste:** `apps/api/test/shopping.int.spec.ts` (estender) + cenários:
    1. Dado pedido de sugestões ao assistente então vem a proposta.
  - **Done:** Código da lista removido do legado; o assistente lê a lista por `chat-queries.ts`. CA-17 é conferido no navegador em EI-176.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts test/shopping` e testes legados. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Um PR para todas as rotas da lista** — o prefixo `/api/shopping-lists` e os serviços legados são compartilhados.
2. **Navegador no fim da etapa** — CA-17 é validado em EI-176.

## Fora de escopo
- Novas regras de sugestão — fora da spec.

## Follow-ups
- [>] **Gravar a marcação de itens na tela da lista** — Etapa 7 (origem EI-169).
