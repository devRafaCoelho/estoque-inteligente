# 010 — Tasks: Baixa de estoque

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-133, EI-135 |
| CA-02 | EI-133, EI-135 |
| CA-03 | EI-135 |
| CA-04 | EI-130, EI-131, EI-133, EI-135 |
| CA-05 | EI-134 |
| CA-06 | EI-132, EI-133, EI-135 |
| CA-07 | EI-130, EI-133, EI-135 |
| CA-08 | EI-131, EI-132, EI-133, EI-135 |
| CA-09 | EI-130, EI-136, EI-137 |
| CA-10 | EI-136, EI-137 |
| CA-11 | EI-137 |
| CA-12 | EI-136, EI-137 |
| CA-13 | EI-130, EI-131, EI-132, EI-133, EI-135 |
| CA-14 | EI-130, EI-135, EI-137, EI-139 |
| CA-15 | EI-138, EI-139 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-130-stock-out-foundation` | EI-130, EI-131, EI-132 | [#67](https://github.com/devRafaCoelho/estoque-inteligente/pull/67) |
| `feat/ei-133-stock-out-draft-routes` | EI-133, EI-134, EI-135 | [#68](https://github.com/devRafaCoelho/estoque-inteligente/pull/68) |
| `feat/ei-136-quick-stock-out` | EI-136, EI-137 | [#69](https://github.com/devRafaCoelho/estoque-inteligente/pull/69) |
| `docs/ei-138-close-stock-out` | EI-138, EI-139 | [#70](https://github.com/devRafaCoelho/estoque-inteligente/pull/70) |

---

## Contrato e domínio

- [x] **EI-130. Definir os contratos da baixa**
  - **Atende:** CA-04, CA-07, CA-09, CA-13, CA-14 (RF-09, RNF-02)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Faltam os schemas das rotas de baixa e dos atalhos.
  - **Onde:** `packages/contracts/src/stock-out.ts` (novo); `packages/contracts/src/index.ts` (alterar).
  - **Fix:** Criar os schemas do design com os limites do Joi e 1 a 200 itens. Aceitar e ignorar `availableQty` e `warning`, aceitar `allowZero`, limitar `note` a 1000 caracteres e definir `ProductResponse`.
  - **Precedente:** `packages/contracts/src/intake.ts`; `legacy/api/src/schemas/stockOutSchemas.js`.
  - **Conceito:** —
  - **Aceite:** Os corpos enviados pelo web são aceitos e 201 itens são recusados.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/stock-out.spec.ts` (criar) + cenários:
    1. Dado o corpo montado pelo web então a validação aceita.
    2. Dado 201 itens ou uma origem `chat` na criação então a validação recusa.
  - **Done:** Contratos da baixa e dos atalhos em `packages/contracts/src/stock-out.ts`.
  - **Resultado:** pass — `vitest run stock-out` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-131. Completar as regras do agregado `StockOut`**
  - **Atende:** CA-04, CA-08, CA-13 (RN-06, RN-10, RNF-02)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** O agregado não limita o número de itens nem define a quantidade padrão.
  - **Onde:** `apps/api/src/modules/inventory/domain/stock-out.ts` e `domain/errors.ts` (alterar).
  - **Fix:** Limitar a 200 itens, expor `assertDraft`, definir a quantidade padrão (sugerida ou 1) e criar os erros de baixa inexistente e de nenhum produto encontrado.
  - **Precedente:** `domain/intake.ts`, linhas 75–88 e 204–210.
  - **Conceito:** DDD — `04-arquitetura.md` §7
  - **Aceite:** Limite e quantidade padrão vivem no domínio.
  - **Validação:** unit
  - **Teste:** `domain/stock-out.spec.ts` (estender) + cenários:
    1. Dado 201 itens então o agregado recusa.
    2. Dado nenhuma sugestão então a quantidade padrão é 1 na unidade do produto.
  - **Done:** Limite de 200 itens, `defaultQuantity`, `assertDraft` público e novos erros de baixa.
  - **Resultado:** pass — `vitest run domain/stock-out` (11/11). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `StockOut` guarda o limite de itens e a regra da quantidade padrão, então qualquer caso de uso que crie uma baixa obedece às mesmas regras.

## Persistência

- [x] **EI-132. Persistir as baixas no Postgres**
  - **Atende:** CA-06, CA-08, CA-13 (RF-04, RN-03, RNF-03)
  - **Camada:** api
  - **Depende de:** EI-131
  - **Problema:** Falta o repositório de baixas em `inventory`.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/stock-out-repository.ts` e `adapters/out/persistence/prisma-stock-out-repository.ts` (novos); `application/ports/stock-ledger.ts`, `adapters/out/persistence/prisma-stock-ledger.ts` e `prisma-intake-repository.ts` (alterar).
  - **Fix:** Implementar criação, busca, busca com lock, gravação, cancelamento em massa e listagem por cursor, filtrando por `user_id` e inserindo itens em lote. Extrair o cursor compartilhado com as entradas e acrescentar ao razão uma leitura de saldos sem lock.
  - **Precedente:** `adapters/out/persistence/prisma-intake-repository.ts`.
  - **Conceito:** Autorização por objeto — `06-api-rest.md` §8
  - **Aceite:** Só o dono acessa a baixa e o número de consultas não cresce com os itens.
  - **Validação:** integration
  - **Teste:** `adapters/out/persistence/prisma-stock-out-repository.int.spec.ts` (criar) + cenários:
    1. Dado uma baixa de outra pessoa então busca e lock não a encontram.
    2. Dado 2 e 50 itens então gravar faz o mesmo número de consultas.
    3. Dado várias baixas então a paginação não repete nem perde registros.
  - **Done:** `StockOutRepository`, `PrismaStockOutRepository`, `StockLedger.read` e `draft-storage.ts` com o cursor comum.
  - **Resultado:** pass — `vitest run prisma-stock-out-repository` (4/4), junto com os demais repositórios (19/19). Gate: `pnpm verify` passou.
  - **Achados:** A tabela guarda só o número de `available_qty`; na releitura ele recebe a unidade do item.
  - **Aprendizado:** Toda consulta do repositório filtra por `user_id`, e o razão filtra pelo escopo. Um id de outra pessoa se comporta como inexistente.

## Rascunhos

- [x] **EI-133. Implementar os casos de uso de rascunho de baixa**
  - **Atende:** CA-01, CA-02, CA-04, CA-06, CA-07, CA-08, CA-13 (RF-01, RF-02, RF-04, RF-05, RF-06, RN-02, RN-03, RN-04, RN-05, RN-06)
  - **Camada:** api
  - **Depende de:** EI-132
  - **Problema:** Faltam os casos de uso que criam e mantêm rascunhos de baixa.
  - **Onde:** `apps/api/src/modules/inventory/application/stock-out-drafts.ts` e `application/use-cases/{parse-stock-out-text,create-stock-out-draft,list-stock-outs,get-stock-out,update-stock-out,cancel-stock-out,clear-stock-out-drafts}.ts` (novos); portas e adapters de log e `apps/api/test/inventory-fakes.ts` (alterar).
  - **Fix:** Ler o texto com intenção `consume` fora de transação, descartar itens sem produto, usar a sugestão de `EstimateConsumption` e calcular o saldo disponível a partir do razão. Registrar `inventory.stock_out_drafted`.
  - **Precedente:** `application/use-cases/parse-intake-text.ts` e `update-intake.ts`; `legacy/api/src/services/StockOutService.js`.
  - **Conceito:** Substituição de Liskov — `04-arquitetura.md` §2
  - **Aceite:** Os rascunhos usam o saldo real e nunca o alteram.
  - **Validação:** unit
  - **Teste:** `application/use-cases/stock-out-drafts.spec.ts` (criar) + cenários:
    1. Dado saldo 2 e texto pedindo 3 então o item traz `exceeds_stock`.
    2. Dado nenhum produto encontrado então o caso de uso falha sem criar rascunho.
    3. Dado quantidade omitida então vale a sugestão ou 1.
  - **Done:** Sete casos de uso de rascunho de baixa, `StockOutDrafter` e o log `inventory.stock_out_drafted`.
  - **Resultado:** pass — `vitest run stock-out-drafts` (4/4). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Os casos de uso dependem só da porta `TextParser`. O mesmo contrato atende entrada e baixa, e o leitor de reserva pode substituir o da IA sem que o caso de uso perceba.

- [x] **EI-134. Ligar o assistente aos rascunhos de baixa**
  - **Atende:** CA-05 (RF-03)
  - **Camada:** api
  - **Depende de:** EI-130, EI-133
  - **Problema:** O assistente legado ainda depende de `StockOutService`.
  - **Onde:** `apps/api/src/legacy-bridge/intake-drafts.ts` e `legacy-app.ts`, `src/server.ts`, `apps/api/src/modules/inventory/adapters/in/intake-drafts.facade.ts`, `legacy/api/src/embedded.js`, `embedded.d.ts`, `services/IntakeDraftsBridge.js` e `services/ChatToolsService.js`, linha 171 (alterar).
  - **Fix:** Acrescentar à ponte uma função que cria rascunhos de baixa com origem `chat`, fora da cota de leitura.
  - **Precedente:** EI-119.
  - **Conceito:** —
  - **Aceite:** A proposta do assistente gera um rascunho `chat` por `inventory`.
  - **Validação:** integration
  - **Teste:** `apps/api/test/stock-out-chat.int.spec.ts` (criar) + cenários:
    1. Dado uma mensagem de baixa no chat então o rascunho nasce com origem `chat`.
    2. Dado um produto desconhecido então o assistente recebe a mensagem de negócio.
  - **Done:** Ponte ampliada com `proposeStockOutFromChat`; o assistente cria rascunhos com origem `chat`.
  - **Resultado:** pass — `vitest run stock-out-chat` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-135. Migrar as rotas de rascunho de baixa**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-06, CA-07, CA-08, CA-13, CA-14 (RF-09, RN-01, RN-07)
  - **Camada:** api
  - **Depende de:** EI-134
  - **Problema:** As rotas de rascunho de baixa ainda estão no legado.
  - **Onde:** `apps/api/src/modules/inventory/adapters/in/http/stock-outs.controller.ts` e `stock-out.mapper.ts` (novos); `inventory.module.ts`, `inventory-errors.ts` e os arquivos de rota, controller e schema de baixa do legado (alterar); `StockOutService.js` e `ProductMatcherService.js` (remover).
  - **Fix:** Expor as sete rotas, com `@DailyLimit('parse')` na leitura de texto, e deixar no legado só `confirm`. Antes da troca, passar as baixas de produção pelo repositório, pelo mapper e pelo contrato.
  - **Precedente:** `adapters/in/http/intakes.controller.ts`.
  - **Conceito:** —
  - **Aceite:** As sete rotas vêm do Nest e obedecem ao contrato.
  - **Validação:** contract
  - **Teste:** `apps/api/test/stock-outs.int.spec.ts` (criar) + cenários:
    1. Dado a cota gasta em entradas então a leitura de baixa recebe `429`.
    2. Dado `availableQty` 100 enviado pelo cliente então vale o saldo real.
    3. Dado 2 e 50 produtos então montar o rascunho faz o mesmo número de consultas e os logs não trazem nomes.
  - **Done:** Sete rotas de rascunho em `StockOutsController`; `StockOutService` e `ProductMatcherService` removidos do legado.
  - **Resultado:** pass — `vitest run stock-outs` (7/7). Gate: `pnpm verify` passou.
  - **Achados:** A única baixa em produção passou pelo repositório, pelo mapper e pelo contrato antes da troca.
  - **Aprendizado:** —

## Atalhos

- [x] **EI-136. Implementar os atalhos de consumo**
  - **Atende:** CA-09, CA-10, CA-12 (RF-07, RF-08, RN-08, RN-09)
  - **Camada:** api
  - **Depende de:** EI-133
  - **Problema:** Faltam os casos de uso dos atalhos e a porta de alertas.
  - **Onde:** `apps/api/src/modules/inventory/application/quick-stock-out.ts`, `application/ports/stock-alerts.ts` e `application/use-cases/{quick-consume,quick-mark-out}.ts` (novos); `application/ports/product-catalog.ts`, `adapters/out/catalog/catalog-adapter.ts`, log e fakes (alterar).
  - **Fix:** Aplicar a saída por `ApplyStockChanges` com as origens e notas do design, ler a representação do produto pelo catálogo e reavaliar alertas depois do commit.
  - **Precedente:** `adapters/in/product-stock.adapter.ts`; `legacy/api/src/services/ProductService.js`, linhas 119–205.
  - **Conceito:** —
  - **Aceite:** Saldo, movimentação e estimativa mudam juntos, e falha de alertas só gera log.
  - **Validação:** unit
  - **Teste:** `application/use-cases/quick-stock-out.spec.ts` (criar) + cenários:
    1. Dado saldo 5 quando consumo 2 então resta 3; consumir 10 é recusado.
    2. Dado saldo 0 quando marco como esgotado então não há movimentação.
    3. Dado alertas indisponíveis então o atalho conclui.
  - **Done:** `QuickConsume`, `QuickMarkOut`, `QuickStockOut`, porta `StockAlerts` e `ProductCatalog.views`.
  - **Resultado:** pass — `vitest run quick-stock-out` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-137. Migrar as rotas dos atalhos**
  - **Atende:** CA-09, CA-10, CA-11, CA-12, CA-14 (RF-09, RN-01, RNF-01)
  - **Camada:** api
  - **Depende de:** EI-136
  - **Problema:** Os atalhos ainda estão no legado, sujeitos a perder alterações simultâneas.
  - **Onde:** `apps/api/src/modules/inventory/adapters/in/http/quick-stock-out.controller.ts` (novo); `inventory.module.ts`, `inventory-errors.ts`, `app.module.ts`, `legacy-bridge/compat/`, `legacy/api/src/routes/index.js`, `docs/paths.js` e `apps/api/test/catalog-products.int.spec.ts`, linhas 370–380 (alterar); `productRoutes.js`, `ProductController.js` e `ProductService.js` (remover).
  - **Fix:** Expor `consume` e `mark-out`, ligar a implementação transitória de alertas na composição e esperar os atalhos no Nest no teste do catálogo.
  - **Precedente:** `CatalogModule.withDeps`.
  - **Conceito:** Transações e concorrência — `07-banco-de-dados.md` §5
  - **Aceite:** Atalhos simultâneos preservam o saldo e `pnpm test:e2e` passa sem mudar `apiFlow.test.mjs`.
  - **Validação:** contract
  - **Teste:** `apps/api/test/quick-stock-out.int.spec.ts` (criar) e `pnpm test:e2e` + cenários:
    1. Dado saldo 10 e consumos paralelos de 3 e 4 então resta 3; com saldo 5 só um é aceito.
    2. Dado um produto marcado como esgotado então o alerta é gerado.
  - **Done:** `QuickStockOutController` expõe `consume` e `mark-out`; rota, controller e serviço de produtos saíram do legado.
  - **Resultado:** pass — `vitest run quick-stock-out` (5/5) e `pnpm test:e2e` (214 testes de integração e 25 verificações e2e). Gate: `pnpm verify` passou.
  - **Achados:** Os testes de paridade do catálogo passaram a montar a resposta legada com `ProductRepository` e `productDto`, que continuam no legado.
  - **Aprendizado:** Travar a linha do produto com `FOR NO KEY UPDATE` faz o segundo atalho esperar o primeiro e ler o saldo já atualizado, sem perder alterações.

## Validação e fechamento

- [x] **EI-138. Validar a baixa no web local**
  - **Atende:** CA-15 (RN-01)
  - **Camada:** api
  - **Depende de:** EI-135, EI-137
  - **Problema:** Falta provar que o web legado funciona sem mudanças.
  - **Onde:** Web em `localhost:5173` com `pnpm dev`.
  - **Fix:** Percorrer `/baixa` e os atalhos da tela do produto.
  - **Precedente:** EI-128.
  - **Conceito:** —
  - **Aceite:** Tudo funciona sem alterações em `apps/web`.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador:
    1. Dado o web local quando crio, edito, salvo e cancelo uma baixa então cada ação funciona.
    2. Dado a tela do produto quando consumo e marco como acabou então o saldo muda.
  - **Done:** Roteiro percorrido no web local sem alterar `apps/web`.
  - **Resultado:** pass — Criação por texto, edição com aviso de excesso, listagem e cancelamento em `/baixa`; em `/produtos/:id`, consumo de 3 (10 → 7) e "Marcar acabou" (7 → 0). Gate: `pnpm verify` passou.
  - **Achados:** O web legado não chama `PATCH /api/stock-outs/:id` por nenhuma tela; a gravação foi feita no navegador pelo próprio serviço e montador de payload do web, e a tela releu o rascunho salvo.
  - **Aprendizado:** —

- [x] **EI-139. Documentar a migração da baixa**
  - **Atende:** CA-14, CA-15 (RF-09, RN-01)
  - **Camada:** api
  - **Depende de:** EI-138
  - **Problema:** A documentação precisa refletir as rotas migradas.
  - **Onde:** `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/04-ambientes-e-deploy.md`, `docs/specs/README.md`, `apps/api/README.md` e `spec.md` (alterar).
  - **Fix:** Registrar as rotas de baixa e os atalhos em `inventory` e marcar a spec como concluída.
  - **Precedente:** EI-129.
  - **Conceito:** —
  - **Aceite:** Docs atualizados.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos:
    1. Dado os documentos então citam a baixa e os atalhos em `inventory`.
  - **Done:** Status, arquitetura, ambientes, índice de specs e README da API atualizados; spec 010 concluída.
  - **Resultado:** pass — Leitura dos documentos alterados. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Rascunhos numa única troca** — todas as rotas de rascunho dependem de `StockOutService`; migrá-las juntas, com a ponte do assistente, permite removê-lo de uma vez.
2. **Leitura de saldo sem lock nos rascunhos** — montar um rascunho não altera saldo, então `StockLedger.read` dispensa travar produtos.
3. **Nome do repositório** — `prisma-stock-out-repository.ts`, no padrão dos arquivos existentes.
4. **Colaboradores comuns** — `application/stock-out-drafts.ts` e `application/quick-stock-out.ts` evitam repetir código entre casos de uso.
5. **Ponte do assistente ampliada** — os arquivos da ponte de entrada ganham uma segunda função, em vez de duplicar a estrutura.
6. **Origem padrão `manual`** em `POST /api/stock-outs`.
7. **Representação do produto** — a porta declara a forma da resposta, porque `application/` não importa contratos.
8. **`productSchemas.js` continua no legado** — `CATEGORIES` e `UNITS` ainda são usados por outros serviços.
9. **Caminhos relativos nos testes** — partem de `apps/api/src/modules/inventory/`.

## Fora de escopo
- Confirmar a baixa — spec 011.
- Trocar os atalhos do web pelo rascunho — Etapa 7.
- Gerar lembretes de consumo — Etapa 6.
- Desfazer uma baixa — não existe hoje.

## Follow-ups
- [>] **Trocar os atalhos de baixa pelo rascunho e retirar as rotas** — Etapa 7 (origem EI-137).
