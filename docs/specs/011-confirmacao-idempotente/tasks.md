# 011 — Tasks: Confirmação idempotente

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-140, EI-142, EI-147, EI-148 |
| CA-02 | EI-142, EI-147, EI-148 |
| CA-03 | EI-140, EI-143, EI-147, EI-148 |
| CA-04 | EI-145, EI-146 |
| CA-05 | EI-145, EI-146, EI-147, EI-148 |
| CA-06 | EI-142, EI-145, EI-146, EI-147, EI-148 |
| CA-07 | EI-144, EI-146, EI-148 |
| CA-08 | EI-141, EI-144, EI-145, EI-146, EI-147, EI-148 |
| CA-09 | EI-141, EI-146, EI-148 |
| CA-10 | EI-140, EI-141, EI-144, EI-146 |
| CA-11 | EI-141, EI-146 |
| CA-12 | EI-146 |
| CA-13 | EI-145, EI-146 |
| CA-14 | EI-141, EI-146 |
| CA-15 | EI-149 |
| CA-16 | EI-140, EI-146, EI-148, EI-151 |
| CA-17 | EI-150, EI-151 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-140-idempotency` | EI-140, EI-141 | [#71](https://github.com/devRafaCoelho/estoque-inteligente/pull/71) |
| `feat/ei-142-confirmation-ports` | EI-142, EI-143, EI-144 | [#72](https://github.com/devRafaCoelho/estoque-inteligente/pull/72) |
| `feat/ei-145-confirm-stock-out` | EI-145, EI-146 | [#73](https://github.com/devRafaCoelho/estoque-inteligente/pull/73) |
| `feat/ei-147-confirm-intake` | EI-147, EI-148 | [#74](https://github.com/devRafaCoelho/estoque-inteligente/pull/74) |
| `chore/ei-149-drop-media-url` | EI-149 | [#75](https://github.com/devRafaCoelho/estoque-inteligente/pull/75) |
| `docs/ei-150-close-stage-4` | EI-150, EI-151 | [#76](https://github.com/devRafaCoelho/estoque-inteligente/pull/76) |

---

## Contrato e idempotência

- [x] **EI-140. Definir os contratos da confirmação**
  - **Atende:** CA-01, CA-03, CA-10, CA-16 (RF-08, RNF-03)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Faltam os schemas das duas confirmações e da chave.
  - **Onde:** `packages/contracts/src/intake.ts` e `stock-out.ts` (alterar).
  - **Fix:** Criar os schemas do design, aceitar data ou data e hora ISO 8601 em `purchasedAt` e validar a chave com 1 a 255 caracteres ASCII visíveis.
  - **Precedente:** `legacy/api/src/schemas/intakeSchemas.js`.
  - **Conceito:** —
  - **Aceite:** Os corpos do web são aceitos e uma chave de 256 caracteres é recusada.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/confirm.spec.ts` (criar) + cenários:
    1. Dado `purchasedAt` como data ou data e hora então é aceito.
    2. Dado uma chave vazia ou com 256 caracteres então é recusada.
  - **Done:** Schemas das confirmações e de `IdempotencyKey` em `intake.ts` e `stock-out.ts`.
  - **Resultado:** pass — `vitest run confirm` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-141. Criar a tabela e o mecanismo de idempotência**
  - **Atende:** CA-08, CA-09, CA-10, CA-11, CA-14 (RF-05, RN-07, RN-08, RNF-01, RNF-04)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Não existe onde guardar a resposta de uma requisição repetível.
  - **Onde:** `apps/api/prisma/schema.prisma` (alterar); migration `add_idempotency_keys`, `apps/api/src/shared/idempotency/` e `apps/api/src/modules/account/account-deletion.service.ts` (novo e alterar).
  - **Fix:** Criar `idempotency_keys`, o hash canônico e a execução na mesma transação, com limpeza de até 100 vencidas, reserva por `ON CONFLICT DO NOTHING` e validade de 24 horas. Apagar as chaves na exclusão da conta e registrar `idempotency.replayed` e `idempotency.mismatch`.
  - **Precedente:** `apps/api/src/shared/rate-limit/`; `ProductRepository.lockNames`.
  - **Conceito:** Idempotência — `06-api-rest.md` §3
  - **Aceite:** A mesma chave executa uma vez e só guarda sucessos.
  - **Validação:** integration
  - **Teste:** `apps/api/src/shared/idempotency/request-hash.spec.ts` e `idempotency.store.int.spec.ts` (criar) + cenários:
    1. Dado corpos com chaves em outra ordem então o hash é igual.
    2. Dado duas execuções paralelas com a mesma chave então a operação roda uma vez.
    3. Dado uma chave vencida então ela deixa de valer e é apagada.
  - **Done:** Tabela `idempotency_keys`, `IdempotencyStore` em `shared/idempotency` e limpeza na exclusão de conta.
  - **Resultado:** pass — `vitest run request-hash` (2/2) e `idempotency.store` (4/4). Gate: `pnpm verify` passou.
  - **Achados:** A limpeza das vencidas usa `FOR UPDATE SKIP LOCKED`, e a própria chave vencida é apagada à parte para não ser reaproveitada.
  - **Aprendizado:** Reservar a chave com `ON CONFLICT DO NOTHING` na mesma transação da operação faz a requisição concorrente esperar e receber a resposta original. Se a operação falha, a reserva some junto.

## Portas e adapters

- [x] **EI-142. Preparar os produtos de uma entrada no catálogo**
  - **Atende:** CA-01, CA-02, CA-06 (RF-02, RN-05, RNF-02)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** O catálogo não resolve nem cria produtos em lote para uma entrada.
  - **Onde:** `apps/api/src/modules/catalog/catalog-directory.service.ts` e `product.repository.ts` (alterar).
  - **Fix:** `prepareIntake` pega o lock de nomes, resolve por id ou nome e cria os ausentes com saldo zero e mínimo 1. `applyIntakeDetails` atualiza unidade, categoria e preço em lote.
  - **Precedente:** `ProductService.insert`; `legacy/api/src/services/IntakeConfirmService.js`, linhas 60–135.
  - **Conceito:** Transações no ORM e migrations — `07-banco-de-dados.md` §4
  - **Aceite:** Duas preparações paralelas do mesmo nome criam um só produto.
  - **Validação:** integration
  - **Teste:** `apps/api/test/catalog-intake.int.spec.ts` (criar) + cenários:
    1. Dado "Granola" em duas transações paralelas então surge um produto.
    2. Dado um item sem preço então o preço atual é mantido.
  - **Done:** `prepareIntake` e `applyIntakeDetails` em `CatalogDirectoryService`, com consultas em lote.
  - **Resultado:** pass — `vitest run catalog-intake` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** O lock consultivo de nomes do catálogo serializa a resolução dentro da transação, então duas entradas paralelas não criam o mesmo produto.

- [x] **EI-143. Gravar o gasto da entrada por uma porta transitória**
  - **Atende:** CA-03 (RF-03, RN-04)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** O financeiro segue no legado e seu pool não participa da transação.
  - **Onde:** `apps/api/src/modules/inventory/domain/events.ts` (alterar); `apps/api/src/modules/inventory/application/ports/purchase-recorder.ts` e `apps/api/src/legacy-bridge/compat/purchase-recorder.ts` (novos); `compat.module.ts` (alterar).
  - **Fix:** Derivar o gasto de `IntakeConfirmed` só com itens precificados e gravá-lo com o Prisma na transação corrente.
  - **Precedente:** `legacy-bridge/compat/shopping-lists.attacher.ts`; `legacy/api/src/repositories/PurchaseRepository.js`, linhas 84–120.
  - **Conceito:** Eventos de domínio — `04-arquitetura.md` §7
  - **Aceite:** O gasto acompanha o commit ou o rollback da transação.
  - **Validação:** integration
  - **Teste:** `apps/api/src/legacy-bridge/compat/purchase-recorder.int.spec.ts` (criar) + cenários:
    1. Dado um item de 2 × 4,50 e outro sem preço então o total é 9.
    2. Dado uma falha na transação então nenhum gasto fica.
  - **Done:** `purchaseOf` deriva o gasto de `IntakeConfirmed`; `CompatPurchaseRecorder` grava na transação corrente.
  - **Resultado:** pass — `vitest run domain/events` (2/2) e `purchase-recorder` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Montar o gasto só a partir de `IntakeConfirmed` deixa o caminho pronto para entregar o mesmo evento por outbox na Etapa 5.

- [x] **EI-144. Ligar idempotência, catálogo e repositórios à confirmação**
  - **Atende:** CA-07, CA-08, CA-10 (RF-05, RN-02, RN-09)
  - **Camada:** api
  - **Depende de:** EI-141, EI-142
  - **Problema:** Os casos de uso precisam das portas e da transição condicional.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/idempotency-guard.ts` e `adapters/out/shared-idempotency-guard.ts` (novos); portas e adapters de catálogo e dos repositórios, `domain/intake.ts`, `domain/errors.ts` e fakes (alterar).
  - **Fix:** Adaptar `shared/idempotency` e o catálogo, gravar a confirmação com `WHERE status = 'draft'` e permitir revisar os itens antes de resolver produtos.
  - **Precedente:** `adapters/out/persistence/transactional-unit-of-work.ts`.
  - **Conceito:** —
  - **Aceite:** Uma segunda gravação de confirmação é recusada.
  - **Validação:** integration
  - **Teste:** `adapters/out/persistence/prisma-intake-repository.int.spec.ts` e `prisma-stock-out-repository.int.spec.ts` (estender) + cenários:
    1. Dado um rascunho já confirmado então gravar outra confirmação falha.
  - **Done:** `IdempotencyGuard`, `SharedIdempotencyGuard`, novas operações em `ProductCatalog`, `Intake.review` e gravação condicionada a `status = 'draft'`.
  - **Resultado:** pass — `vitest run prisma-intake-repository prisma-stock-out-repository` (12/12). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

## Confirmação de baixa

- [x] **EI-145. Implementar `ConfirmStockOut`**
  - **Atende:** CA-04, CA-05, CA-06, CA-08, CA-13 (RF-04, RF-06, RN-03, RN-04, RN-06, RN-10)
  - **Camada:** api
  - **Depende de:** EI-144
  - **Problema:** Falta o caso de uso que confirma uma baixa.
  - **Onde:** `apps/api/src/modules/inventory/application/use-cases/confirm-stock-out.ts` e `application/confirmation.ts` (novos); `apply-stock-changes.ts`, log e fakes (alterar).
  - **Fix:** Travar rascunho e produtos, aplicar as variações decididas pelo agregado, atualizar estimativas e reavaliar alertas só depois de uma execução nova.
  - **Precedente:** `legacy/api/src/services/StockOutConfirmService.js`.
  - **Conceito:** Transações, isolamento e concorrência — `07-banco-de-dados.md` §5
  - **Aceite:** A baixa é aplicada uma vez, tudo ou nada.
  - **Validação:** unit
  - **Teste:** `application/use-cases/confirm-stock-out.spec.ts` (criar) + cenários:
    1. Dado saldo 5 e baixa de 8 então só com autorização o saldo zera.
    2. Dado uma repetição com a mesma chave então os alertas não são reavaliados.
  - **Done:** `ConfirmStockOut`, `Confirmer` e `ApplyStockChanges.record`.
  - **Resultado:** pass — `vitest run confirm-stock-out` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** A nota da movimentação segue a origem da baixa; a de texto continua "Baixa por texto".
  - **Aprendizado:** Travar sempre na mesma ordem (chave, rascunho, produtos por id) impede deadlock, e a transação única garante que uma falha no meio não deixe nada gravado.

- [x] **EI-146. Migrar a confirmação de baixa**
  - **Atende:** CA-04, CA-05, CA-06, CA-07, CA-08, CA-09, CA-10, CA-11, CA-12, CA-13, CA-14, CA-16 (RF-08, RN-01, RN-07)
  - **Camada:** api
  - **Depende de:** EI-140, EI-145
  - **Problema:** `POST /api/stock-outs/:id/confirm` ainda está no legado.
  - **Onde:** `apps/api/src/shared/idempotency/` (novo); `apps/api/src/modules/inventory/adapters/in/http/stock-outs.controller.ts`, `inventory.module.ts`, `inventory-errors.ts`, `app.setup.ts` e `legacy/api/src/routes/index.js` (alterar); rotas, controller, serviço, repositórios, DTO e schema de baixa do legado (remover).
  - **Fix:** Ler e documentar `Idempotency-Key`, responder `Idempotent-Replayed: true` nas repetições, expor o header no CORS e mapear os erros de negócio para `400`.
  - **Precedente:** `adapters/in/http/stock-outs.controller.ts`.
  - **Conceito:** Status codes — `06-api-rest.md` §4
  - **Aceite:** A rota vem do Nest e resiste a requisições simultâneas.
  - **Validação:** contract
  - **Teste:** `apps/api/test/confirm-stock-out.int.spec.ts` (criar) + cenários:
    1. Dado duas confirmações simultâneas sem chave então uma recebe `200` e a outra `400`.
    2. Dado dois produtos em ordens opostas então ambas as confirmações terminam.
    3. Dado a conta excluída então suas chaves somem.
  - **Done:** `POST /api/stock-outs/:id/confirm` no Nest com `Idempotency-Key` opcional; todo o código de baixa saiu do legado.
  - **Resultado:** pass — `vitest run confirm-stock-out` (8/8). Gate: `pnpm verify` passou.
  - **Achados:** Itens excluídos perdem vínculos novos com produtos fora do escopo, que antes podiam causar erro de chave estrangeira.
  - **Aprendizado:** A repetição devolve o mesmo `200` da primeira execução, sinalizado por `Idempotent-Replayed`. Reusar a chave com outro conteúdo é `422`, porque a requisição é válida na forma mas contradiz o uso anterior.

## Confirmação de entrada

- [x] **EI-147. Implementar `ConfirmIntake`**
  - **Atende:** CA-01, CA-02, CA-03, CA-05, CA-06, CA-08 (RF-01, RF-02, RF-03, RN-03, RN-04, RN-05)
  - **Camada:** api
  - **Depende de:** EI-143, EI-145
  - **Problema:** Falta o caso de uso que confirma uma entrada.
  - **Onde:** `apps/api/src/modules/inventory/application/use-cases/confirm-intake.ts` (novo); fakes (alterar).
  - **Fix:** Seguir a ordem rascunho, nomes e produtos; somar o saldo com nota por origem e gravar o gasto derivado do evento.
  - **Precedente:** `legacy/api/src/services/IntakeConfirmService.js`.
  - **Conceito:** Transações, isolamento e concorrência — `07-banco-de-dados.md` §5
  - **Aceite:** Saldo, produtos e gasto são gravados juntos.
  - **Validação:** unit
  - **Teste:** `application/use-cases/confirm-intake.spec.ts` (criar) + cenários:
    1. Dado saldo 2 e entrada de 3 então o saldo é 5.
    2. Dado uma entrada sem preços então não há gasto.
  - **Done:** `ConfirmIntake`, com notas por origem e gasto derivado do evento.
  - **Resultado:** pass — `vitest run confirm-intake` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Seguir a mesma ordem de locks do catálogo (nomes antes das linhas de produto) evita deadlock entre os dois módulos que participam da transação.

- [x] **EI-148. Migrar a confirmação de entrada**
  - **Atende:** CA-01, CA-02, CA-03, CA-05, CA-06, CA-07, CA-08, CA-09, CA-16 (RF-08, RN-01, RNF-02)
  - **Camada:** api
  - **Depende de:** EI-146, EI-147
  - **Problema:** `POST /api/intakes/:id/confirm` ainda está no legado.
  - **Onde:** `apps/api/src/modules/inventory/adapters/in/http/intakes.controller.ts`, `inventory.module.ts`, `app.module.ts`, `legacy/api/src/routes/index.js`, `docs/paths.js`, `tests/proposeIntake.test.mjs` e `apps/api/test/intakes.int.spec.ts` (alterar); rotas, controller, serviço, repositórios, DTO, schema de entrada e `draftDocument.js` do legado (remover).
  - **Fix:** Expor a rota, ligar o gravador de gastos e garantir pelo teste da ponte que o assistente só cria rascunhos.
  - **Precedente:** EI-146.
  - **Conceito:** —
  - **Aceite:** A rota vem do Nest e o gasto aparece no financeiro legado.
  - **Validação:** contract
  - **Teste:** `apps/api/test/confirm-intake.int.spec.ts` (criar) e `pnpm test:e2e` + cenários:
    1. Dado dois rascunhos paralelos com "Granola" então há um produto com a soma.
    2. Dado um rascunho gravado no formato legado então a confirmação funciona.
    3. Dado 200 itens então a confirmação termina dentro do prazo.
  - **Done:** `POST /api/intakes/:id/confirm` no Nest; todo o código de entrada saiu do legado.
  - **Resultado:** pass — `vitest run confirm-intake` (7/7) e `pnpm test:e2e` (240 testes de integração e 25 verificações e2e). Gate: `pnpm verify` passou.
  - **Achados:** `CompatModule` já chegava a `inventory` desde EI-137, então `app.module.ts` não precisou mudar. Testes garantem que a ponte e `IntakeDraftsFacade` só criam rascunhos.
  - **Aprendizado:** —

## Remoção de `media_url`

- [x] **EI-149. Remover a coluna `media_url`**
  - **Atende:** CA-15 (RF-07, RNF-05)
  - **Camada:** api
  - **Depende de:** EI-148
  - **Problema:** A coluna do caminho da foto continua no banco.
  - **Onde:** Migration `drop_stock_intakes_media_url` (nova); `apps/api/prisma/schema.prisma` e `apps/api/test/intake-photo.int.spec.ts`, linha 89 (alterar).
  - **Fix:** Conferir que a coluna está vazia em produção e que a versão publicada já não a usa; então removê-la.
  - **Precedente:** `apps/api/prisma/stock-balance-audit.int.spec.ts`.
  - **Conceito:** Transações no ORM e migrations — `07-banco-de-dados.md` §4
  - **Aceite:** A coluna some e as entradas antigas continuam legíveis.
  - **Validação:** integration
  - **Teste:** `apps/api/prisma/drop-media-url.int.spec.ts` (criar) + cenários:
    1. Dado uma entrada anterior à migration então ela continua legível depois.
  - **Done:** Migration `drop_stock_intakes_media_url`; campo removido de `schema.prisma`.
  - **Resultado:** pass — `vitest run drop-media-url` (1/1). Gate: `pnpm verify` passou.
  - **Achados:** Antes do PR, a confirmação de entrada do Nest já estava publicada e nenhuma das 3 entradas em produção tinha `media_url`. A migration aborta se encontrar algum valor, o que dispensa uma branch de segurança. O campo `mediaUrl: null` continua no contrato por compatibilidade.
  - **Aprendizado:** Em expand/contract, o código deixa de usar a coluna num deploy e ela só sai num deploy seguinte, para que a versão anterior continue funcionando durante a troca.

## Validação e fechamento

- [x] **EI-150. Validar as confirmações no web local**
  - **Atende:** CA-17 (RN-01, RN-09)
  - **Camada:** api
  - **Depende de:** EI-149
  - **Problema:** Falta provar que o web legado confirma sem mudanças.
  - **Onde:** Web em `localhost:5173` com `pnpm dev`.
  - **Fix:** Confirmar uma entrada com preço e uma baixa.
  - **Precedente:** EI-138.
  - **Conceito:** —
  - **Aceite:** As mensagens são as mesmas e o estoque é atualizado.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador:
    1. Dado uma entrada com preço quando confirmo então vejo a mensagem com gasto e o estoque somado.
    2. Dado uma baixa quando confirmo então o estoque diminui.
  - **Done:** Roteiro percorrido no web local sem alterar `apps/web`.
  - **Resultado:** pass — Entrada de 3 × R$ 10 confirmada com "Estoque atualizado (1 itens) e compra registrada", saldo 3 e R$ 30 no financeiro; baixa de 1 confirmada com "Baixa confirmada (1 itens)" e saldo 2. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-151. Documentar a confirmação e encerrar a Etapa 4**
  - **Atende:** CA-16, CA-17 (RF-08, RN-01)
  - **Camada:** api
  - **Depende de:** EI-150
  - **Problema:** A documentação precisa refletir o fim da etapa.
  - **Onde:** `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/03-banco-de-dados.md`, `docs/06-aprendizado.md`, `docs/specs/README.md`, `apps/api/README.md` e `spec.md` (alterar).
  - **Fix:** Registrar a idempotência, a remoção de `media_url` e o encerramento da Etapa 4.
  - **Precedente:** EI-095.
  - **Conceito:** —
  - **Aceite:** Docs atualizados.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos:
    1. Dado os documentos então a Etapa 4 consta como concluída.
  - **Done:** Docs de status, arquitetura, banco, roadmap, aprendizado, specs e API atualizados; Etapa 4 encerrada.
  - **Resultado:** pass — Leitura dos documentos alterados. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Exclusão de conta por limpeza explícita** — a exclusão anonimiza o usuário, então a cascata da FK não dispara. `AccountDeletionService` apaga as chaves na mesma transação.
2. **Resposta guardada no formato do contrato** — o controller entrega ao caso de uso a função que monta a resposta, para que a repetição devolva exatamente o mesmo JSON.
3. **Baixa antes da entrada** — a baixa tem menos dependências e estreia o mecanismo HTTP de idempotência.
4. **Itens repetidos na resposta** — cada ocorrência traz o estado final do produto.
5. **`last_purchased_at` continua sendo o instante da confirmação**, como no legado; `purchasedAt` vale para o gasto.
6. **Categoria da linha do gasto** — usa a do evento, `other` quando ausente, que o financeiro já tratava igual a nulo.
7. **`media_url` em PR próprio**, depois que a confirmação de entrada estiver publicada.
8. **Caminhos relativos nos testes** — partem de `apps/api/src/modules/inventory/`.

## Fora de escopo
- Exigir a chave e enviá-la pelo web — Etapa 7.
- Outbox e atualização da lista de compras — Etapa 5.
- Idempotência em outras rotas e estorno — fora da spec.

## Follow-ups
- [>] **Substituir `CompatPurchaseRecorder` pelo outbox** — Etapa 5 (origem EI-143).
- [>] **Exigir `Idempotency-Key` nas confirmações** — Etapa 7 (origem EI-146).
