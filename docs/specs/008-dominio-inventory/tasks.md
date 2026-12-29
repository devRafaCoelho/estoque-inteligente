undefined[#52](https://github.com/devRafaCoelho/estoque-inteligente/pull/52)undefined[#51](https://github.com/devRafaCoelho/estoque-inteligente/pull/51)undefined[#50](https://github.com/devRafaCoelho/estoque-inteligente/pull/50)undefined[#49](https://github.com/devRafaCoelho/estoque-inteligente/pull/49)# 008 — Tasks: Domínio do estoque

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-096 |
| CA-02 | EI-096 |
| CA-03 | EI-098, EI-099 |
| CA-04 | EI-098, EI-099 |
| CA-05 | EI-097, EI-099 |
| CA-06 | EI-097, EI-102, EI-103 |
| CA-07 | EI-102 |
| CA-08 | EI-102 |
| CA-09 | EI-102 |
| CA-10 | EI-100 |
| CA-11 | EI-103 |
| CA-12 | EI-101, EI-102 |
| CA-13 | EI-101 |
| CA-14 | EI-105 |
| CA-15 | EI-105 |
| CA-16 | EI-104 |
| CA-17 | EI-096, EI-104, EI-106 |
| CA-18 | EI-101, EI-105, EI-106 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-096-inventory-domain` | EI-096, EI-097, EI-098, EI-099, EI-100 | *(execução)* |
| `feat/ei-101-stock-ledger` | EI-101, EI-102 | *(execução)* |
| `feat/ei-103-inventory-product-stock` | EI-103, EI-104, EI-105 | *(execução)* |
| `docs/ei-106-close-inventory-domain` | EI-106 | *(execução)* |

---

## Domínio

- [x] **EI-096. Criar os value objects `Quantity` e `Money`**
  - **Atende:** CA-01, CA-02, CA-17 (RF-01, RN-01, RN-02, RNF-01)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Quantidades e preços circulam como `number`, sujeitos a erro de ponto flutuante.
  - **Onde:** `apps/api/src/modules/inventory/domain/` (novos: `quantity.ts`, `money.ts`, `scope.ts`, `errors.ts`).
  - **Fix:** Implementar `Quantity` em milésimos inteiros e `Money` em centavos inteiros, imutáveis, com as validações de RN-01 e RN-02 e os erros de domínio.
  - **Precedente:** `legacy/api/src/utils/money.js`.
  - **Conceito:** DDD (agregado, value object, linguagem ubíqua) — `04-arquitetura.md` §7
  - **Aceite:** A aritmética é exata e as listas de unidades e categorias do domínio coincidem com as dos contratos.
  - **Validação:** unit
  - **Teste:** `domain/quantity.spec.ts` e `domain/money.spec.ts` (criar) + cenários:
    1. Dado 0,1 kg e 0,2 kg quando somo então obtenho 0,3 kg.
    2. Dado kg e litros quando somo então a operação é recusada.
    3. Dado um total de R$ 1,005 quando calculo então obtenho R$ 1,01.
  - **Done:** `Quantity` (milésimos) e `Money` (centavos, BRL) imutáveis, `InventoryScope` e a base `InventoryError` dos erros de domínio.
  - **Resultado:** pass — `vitest run inventory/domain` (13/13). Gate: `pnpm verify` passou.
  - **Achados:** Os dois value objects recusam valores acima da capacidade das colunas `NUMERIC(12, …)`. `Quantity.relabel` é o ponto único que aplica o número em outra unidade, previsto na decisão 2 do design.
  - **Aprendizado:** `domain/quantity.ts` e `domain/money.ts` são value objects: construtor privado, instâncias congeladas e operações que devolvem outra instância. Guardar inteiros elimina o erro de ponto flutuante, e a regra de não misturar unidades fica num só lugar.

- [x] **EI-097. Modelar o saldo e as movimentações**
  - **Atende:** CA-05, CA-06 (RF-03, RN-05, RF-04)
  - **Camada:** api
  - **Depende de:** EI-096
  - **Problema:** A regra de variar o saldo e registrar a movimentação não tem um lugar único.
  - **Onde:** `apps/api/src/modules/inventory/domain/stock-balance.ts` (novo).
  - **Fix:** Implementar `StockBalance` com `increase`, `decrease` (com ou sem autorização para zerar), `empty` e a correção do ADR-0023, devolvendo a `StockMovement` de cada variação.
  - **Precedente:** `legacy/api/src/services/StockOutConfirmService.js`, linhas 58–96.
  - **Conceito:** DDD (agregado, value object, linguagem ubíqua) — `04-arquitetura.md` §7
  - **Aceite:** O saldo nunca fica negativo e toda entrada ou saída efetiva produz uma movimentação.
  - **Validação:** unit
  - **Teste:** `domain/stock-balance.spec.ts` (criar) + cenários:
    1. Dado saldo 5 quando somo 3 e subtraio 2 então o saldo é 6, com as duas movimentações.
    2. Dado saldo 2 quando subtraio 5 sem autorização então é recusado; com autorização, saem 2.
  - **Done:** `StockBalance` imutável com `increase`, `decrease`, `empty` e `correct`, devolvendo o novo saldo e a `StockMovement`.
  - **Resultado:** pass — `vitest run stock-balance` (6/6). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `domain/stock-balance.ts` concentra as invariantes do saldo. Quem chama não calcula o resultado: recebe juntos o novo saldo e a movimentação, então não há como variar o saldo por entrada ou saída sem registrá-la.

- [x] **EI-098. Modelar o agregado `Intake`**
  - **Atende:** CA-03, CA-04 (RF-02, RF-03, RN-03, RN-04)
  - **Camada:** api
  - **Depende de:** EI-096
  - **Problema:** O ciclo de vida da entrada está espalhado pelos serviços legados.
  - **Onde:** `apps/api/src/modules/inventory/domain/` (novos: `draft-status.ts`, `intake.ts`, `events.ts`).
  - **Fix:** Implementar `draft`, `restore`, `edit`, `confirm` e `cancel`. `confirm` aplica a revisão final e devolve `IntakeConfirmed`.
  - **Precedente:** `legacy/api/src/utils/draftDocument.js`.
  - **Conceito:** DDD (agregado, value object, linguagem ubíqua) — `04-arquitetura.md` §7
  - **Aceite:** Só rascunhos mudam de estado e confirmar exige um item incluído.
  - **Validação:** unit
  - **Teste:** `domain/intake.spec.ts` (criar) + cenários:
    1. Dado uma entrada confirmada quando edito então é recusado.
    2. Dado todos os itens excluídos quando confirmo então é recusado.
    3. Dado um item incluído quando confirmo então recebo `IntakeConfirmed`.
  - **Done:** Agregado `Intake` com `draft`, `restore`, `edit`, `confirm` e `cancel`; transições comuns em `draft-status.ts` e evento `IntakeConfirmed`.
  - **Resultado:** pass — `vitest run intake` (8/8). Gate: `pnpm verify` passou.
  - **Achados:** `confirm` aceita `resolvedProductIds` opcional, para que o evento leve os produtos resolvidos na spec 011.
  - **Aprendizado:** `domain/intake.ts` guarda o estado em campo privado e só o altera pelos próprios métodos, que validam tudo antes de mudar. `confirm` devolve o evento em vez de publicá-lo, o que mantém o agregado livre de infraestrutura.

- [x] **EI-099. Modelar o agregado `StockOut`**
  - **Atende:** CA-03, CA-04, CA-05 (RF-02, RF-03, RN-03, RN-04, RN-05)
  - **Camada:** api
  - **Depende de:** EI-097, EI-098
  - **Problema:** Os avisos do preview e as regras de confirmação da baixa vivem em serviços separados.
  - **Onde:** `apps/api/src/modules/inventory/domain/stock-out.ts` (novo) e `events.ts` (alterar).
  - **Fix:** Implementar o ciclo de vida, o cálculo de `availableQty` e `warning` e a confirmação contra os saldos atuais, devolvendo `StockOutConfirmed`.
  - **Precedente:** `legacy/api/src/services/StockOutService.js`, linhas 12–20.
  - **Conceito:** DDD (agregado, value object, linguagem ubíqua) — `04-arquitetura.md` §7
  - **Aceite:** Avisos e confirmação seguem RN-03 a RN-05.
  - **Validação:** unit
  - **Teste:** `domain/stock-out.spec.ts` (criar) + cenários:
    1. Dado saldo 2 e item de 5 quando monto o preview então o aviso é `exceeds_stock`.
    2. Dado um item sem produto quando confirmo então é recusado.
    3. Dado dois itens do mesmo produto quando confirmo então são aplicados em sequência.
  - **Done:** Agregado `StockOut` com cálculo de `availableQty` e `warning` e confirmação sequencial sobre os saldos atuais, devolvendo `StockOutConfirmed` e as variações.
  - **Resultado:** pass — `vitest run stock-out` (9/9). Gate: `pnpm verify` passou.
  - **Achados:** A movimentação de saída é registrada na unidade do produto; o legado gravava a unidade do item. Um item cujo produto não está entre os saldos recebe `product_not_found` no preview.
  - **Aprendizado:** `StockOut.confirm` recebe os saldos atuais e decide sobre eles, aplicando itens repetidos em sequência. O estado só muda depois que todos os itens passam, então uma recusa deixa o rascunho intacto.

- [x] **EI-100. Portar a estimativa de consumo**
  - **Atende:** CA-10 (RF-05, RN-06)
  - **Camada:** api
  - **Depende de:** EI-096
  - **Problema:** O cálculo de consumo e da quantidade sugerida só existe no legado.
  - **Onde:** `apps/api/src/modules/inventory/domain/consumption-estimate.ts` (novo).
  - **Fix:** Portar as funções puras sem mudar fórmulas, recebendo `now` como parâmetro. O formato do payload de lembrete fica para a Etapa 6.
  - **Precedente:** `legacy/api/src/utils/consumptionEstimate.js`.
  - **Conceito:** —
  - **Aceite:** Os cenários legados de estimativa e quantidade sugerida produzem os mesmos resultados.
  - **Validação:** unit
  - **Teste:** `domain/consumption-estimate.spec.ts` (criar), a partir de `consumptionEstimate.test.mjs` e `nudgeSuggestedQuantity.test.mjs`, com os cenários:
    1. Dado menos de três saídas então não há médias a gravar.
    2. Dado uma sugestão maior que o saldo então ela é limitada ao saldo.
  - **Done:** Funções puras de estimativa e de quantidade sugerida em `domain/consumption-estimate.ts`, com `now` obrigatório.
  - **Resultado:** pass — `vitest run consumption-estimate` (14/14). Gate: `pnpm verify` passou.
  - **Achados:** Dos cenários de payload de lembrete, só as verificações de estimativa e de sugestão foram portadas. A estimativa não repete nome e categoria do produto, que pertencem ao catálogo.
  - **Aprendizado:** —

## Persistência

- [x] **EI-101. Criar a auditoria de saldo**
  - **Atende:** CA-12, CA-13, CA-18 (RF-07, RNF-04, RN-09, RF-08)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Alterações de saldo fora do razão não deixam rastro.
  - **Onde:** `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/` e `apps/api/prisma/baseline.int.spec.ts`, linha 52 (alterar).
  - **Fix:** Criar a migration `add_stock_balance_audit` com tabela, índice, trigger de registro e trigger de imutabilidade, mais o modelo Prisma. No teste de baseline, conferir que as tabelas originais foram preservadas.
  - **Precedente:** `apps/api/prisma/migrations/20261229140000_add_updated_at_triggers/migration.sql`.
  - **Conceito:** Triggers de auditoria — `07-banco-de-dados.md` §3
  - **Aceite:** Toda variação de saldo é auditada, os registros são imutáveis e `prisma migrate diff` não aponta divergência.
  - **Validação:** integration
  - **Teste:** `apps/api/prisma/stock-balance-audit.int.spec.ts` (criar) + cenários:
    1. Dado uma alteração direta no banco então surge um registro `unattributed`.
    2. Dado só a troca do nome então nada é registrado.
    3. Dado um registro quando altero ou apago então o banco recusa.
  - **Done:** Migration `add_stock_balance_audit` com `stock_balance_audits`, índice, `trg_products_audit_balance` e `trg_stock_balance_audits_immutable`, mais o modelo `StockBalanceAudit`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts stock-balance-audit baseline` (10/10), incluindo `prisma migrate diff` sem divergência. Gate: `pnpm verify` passou.
  - **Achados:** `actor_id` ficou sem chave estrangeira, porque uma ação referencial conflitaria com a imutabilidade. `changed_at` usa `clock_timestamp()` para ordenar alterações da mesma transação. O teste de baseline passou a exigir que as tabelas originais continuem presentes.
  - **Aprendizado:** A trigger em `products` grava a auditoria dentro do banco, alcançando também o legado e escritas manuais. Autor e origem chegam por `current_setting` de parâmetros locais à transação, e uma segunda trigger recusa `UPDATE` e `DELETE`.

- [x] **EI-102. Implementar o razão de estoque no Postgres**
  - **Atende:** CA-06, CA-07, CA-08, CA-09, CA-12 (RF-04, RNF-02, RNF-03, RF-07, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-097, EI-101
  - **Problema:** Falta um mecanismo de saldo seguro contra concorrência.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/` (novos: `stock-ledger.ts`, `unit-of-work.ts`, `clock.ts`) e `apps/api/src/modules/inventory/adapters/out/persistence/` (novos).
  - **Fix:** Definir as portas e implementar `PrismaStockLedger`: lock ordenado por id com `FOR NO KEY UPDATE` e `scopeSql`, atualização relativa, inserção das movimentações e `set_config` local para a auditoria. Adaptar `UnitOfWork` sobre `TransactionRunner`.
  - **Precedente:** `apps/api/src/legacy-bridge/compat/product-stock.ts`.
  - **Conceito:** Transações e concorrência — `07-banco-de-dados.md` §5; Hexagonal — `04-arquitetura.md` §4
  - **Aceite:** Alterações paralelas preservam o saldo, não há deadlock e a auditoria registra autor e origem.
  - **Validação:** integration
  - **Teste:** `adapters/out/persistence/prisma-stock-ledger.int.spec.ts` (criar) + cenários:
    1. Dado saldo 10 quando duas transações subtraem 3 e 4 em paralelo então o saldo é 3 e as movimentações se encadeiam.
    2. Dado A, B e B, A em paralelo então ambas terminam.
    3. Dado uma falha antes do commit então nada muda.
    4. Dado um produto de outro escopo então ele não é encontrado.
  - **Done:** Portas `StockLedger`, `UnitOfWork` e `Clock`; `PrismaStockLedger`, `TransactionalUnitOfWork` e `SystemClock`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts prisma-stock-ledger` (8/8). Gate: `pnpm verify` passou.
  - **Achados:** As movimentações usam o horário do comando no banco, porque `NOW()` marca o início da transação e poderia inverter a ordem de quem esperou pelo lock. Várias variações do mesmo produto numa gravação geram um único registro de auditoria. `TransactionRunner` ganhou `inTransaction`.
  - **Aprendizado:** `PrismaStockLedger.lock` trava as linhas em ordem de id com `FOR NO KEY UPDATE`, e `save` grava com `quantity = quantity + delta`, conferindo o saldo de partida. A aplicação só conhece a porta `StockLedger`; SQL e Prisma ficam no adapter.

## Aplicação

- [x] **EI-103. Aplicar variações de saldo e atualizar a estimativa**
  - **Atende:** CA-06, CA-11 (RF-04, RF-06, RN-06)
  - **Camada:** api
  - **Depende de:** EI-100, EI-102
  - **Problema:** Falta coordenar saldo, movimentações e estimativa num caso de uso.
  - **Onde:** `apps/api/src/modules/inventory/application/use-cases/` (novos: `apply-stock-changes.ts`, `estimate-consumption.ts`) e `apps/api/test/inventory-fakes.ts` (novo).
  - **Fix:** Criar os casos de uso como classes sem decorators. Após uma saída, recalcular e gravar as médias. Implementar os adapters em memória.
  - **Precedente:** `legacy/api/src/services/ConsumptionEstimateService.js`, linhas 69–96.
  - **Conceito:** Inversão de dependência — `04-arquitetura.md` §2
  - **Aceite:** Os casos de uso rodam sem banco e gravam as médias a partir da terceira saída.
  - **Validação:** unit
  - **Teste:** `application/use-cases/*.spec.ts` (criar) + cenários:
    1. Dado duas saídas quando registro a terceira então as médias são gravadas.
    2. Dado uma única saída então nada é gravado.
  - **Done:** `ApplyStockChanges` e `EstimateConsumption.refresh`, com `InMemoryStockLedger`, `InMemoryUnitOfWork` e `FixedClock` em `test/inventory-fakes.ts`.
  - **Resultado:** pass — `vitest run inventory/application` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Os casos de uso recebem `StockLedger`, `UnitOfWork` e `Clock` pelo construtor e dependem só dessas interfaces. Por isso os mesmos casos de uso rodam com os adapters em memória nos testes e com o Postgres na aplicação.

- [x] **EI-104. Expor as estimativas para outros módulos**
  - **Atende:** CA-16, CA-17 (RF-09, RNF-05, RNF-01)
  - **Camada:** api
  - **Depende de:** EI-103
  - **Problema:** Outros módulos não têm como consultar estimativas de `inventory`.
  - **Onde:** `apps/api/src/modules/inventory/inventory-ledger.module.ts` e `apps/api/src/modules/inventory/adapters/in/inventory-directory.ts` (novos); repositório do razão (alterar).
  - **Fix:** Montar portas e casos de uso com `useFactory` e exportar `InventoryDirectory`, que devolve dados simples. Buscar produtos e saídas em lote, com até 100 saídas por produto.
  - **Precedente:** `apps/api/src/modules/catalog/catalog-directory.service.ts`.
  - **Conceito:** Hexagonal — `04-arquitetura.md` §4
  - **Aceite:** As estimativas respeitam o escopo e usam um número fixo de consultas.
  - **Validação:** integration
  - **Teste:** `apps/api/test/inventory-directory.int.spec.ts` (criar) + cenários:
    1. Dado 2 ou 20 produtos então o número de consultas é igual.
    2. Dado saídas de dois membros da casa então ambas entram na estimativa.
  - **Done:** `InventoryLedgerModule` montando portas e casos de uso com `useFactory`, `EstimateConsumption.estimate` e `InventoryDirectory`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts inventory-directory` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `adapters/in/inventory-directory.ts` é um adapter de entrada: traduz o resultado do caso de uso em dados simples. `InventoryLedgerModule` é a raiz de composição, o único lugar que escolhe as implementações das portas.

- [x] **EI-105. Substituir o `ProductStock` transitório**
  - **Atende:** CA-14, CA-15, CA-18 (RF-08, RN-08, RN-07, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-104
  - **Problema:** O catálogo ainda grava saldo por uma implementação transitória.
  - **Onde:** `apps/api/src/modules/inventory/adapters/in/product-stock.adapter.ts` (novo); `app.module.ts`, `catalog.module.ts`, `compat.module.ts` e `apps/api/test/catalog-service.int.spec.ts` (alterar); `compat/product-stock.ts` (remover).
  - **Fix:** Implementar `ProductStock` sobre os casos de uso, com origens `initial` e `correction` e histórico de todos os membros. `CatalogModule` passa a receber mais de um módulo provedor.
  - **Precedente:** `apps/api/src/modules/household/household.module.ts` (`withDeps`).
  - **Conceito:** Fronteiras do monolito modular — `04-arquitetura.md` §7
  - **Aceite:** Os testes do catálogo e `pnpm test:e2e` passam, e `CompatProductStock` não existe mais.
  - **Validação:** contract
  - **Teste:** `apps/api/test/catalog-products.int.spec.ts` e `catalog-service.int.spec.ts` (estender) + cenários:
    1. Dado um produto criado com 5 e corrigido para 7 então o comportamento anterior se mantém e há dois registros de auditoria.
    2. Dado movimentações de dois membros então o detalhe mostra as duas.
  - **Done:** `ProductStockAdapter` fornecido por `InventoryLedgerModule`, `CatalogModule.withDeps` e remoção de `CompatProductStock`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts catalog-` (27/27) e `pnpm test:e2e` (157 testes de integração e 25 verificações do fluxo). Gate: `pnpm verify` passou.
  - **Achados:** Criado o caso de uso `ListStockHistory` para o adapter não acessar a porta de saída diretamente. A primeira execução completa do e2e estourou o tempo em dois testes de migration por lentidão da máquina; a repetição passou sem mudanças.
  - **Aprendizado:** O catálogo continua dependendo só da interface `ProductStock`, que ele mesmo declara. `inventory` a implementa num adapter de entrada, e `AppModule` liga os dois, então nenhum módulo importa o domínio ou o repositório do outro.

## Fechamento

- [x] **EI-106. Documentar a base do estoque**
  - **Atende:** CA-17, CA-18 (RNF-01, RF-08, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-105
  - **Problema:** A documentação precisa refletir o novo módulo e a auditoria.
  - **Onde:** `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/03-banco-de-dados.md`, `docs/specs/README.md`, `apps/api/README.md` e `spec.md` (alterar).
  - **Fix:** Registrar o módulo, a divisão de colunas do ADR-0025 e `stock_balance_audits`; marcar a spec como concluída.
  - **Precedente:** EI-095.
  - **Conceito:** —
  - **Aceite:** Docs atualizados.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos:
    1. Dado os documentos então citam `inventory` e a auditoria de saldo.
  - **Done:** Documentação atualizada e spec 008 concluída.
  - **Resultado:** pass — `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/03-banco-de-dados.md` e `apps/api/README.md` citam `inventory` e a auditoria de saldo. Gate: `pnpm verify` passou.
  - **Achados:** Corrigido o cabeçalho quebrado da tabela em `docs/specs/README.md`.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Domínio inteiro num PR** — são classes puras, sem efeito em produção até serem ligadas.
2. **Auditoria junto com o razão** — o teste do razão já comprova autor e origem.
3. **Persistência de rascunhos nas specs 009 e 010** — aqui só existem os agregados.
4. **Sem validação no navegador** — nenhuma tela muda, e o histórico ampliado é coberto pelo teste de contrato.

## Fora de escopo
- Rotas de entrada e de baixa — specs 009, 010 e 011.
- Publicação dos eventos pelo outbox — Etapa 5.
- Conversão entre unidades e consulta da auditoria pela API — fora da spec.

## Follow-ups
- [>] **Publicar `IntakeConfirmed` e `StockOutConfirmed` pelo outbox** — Etapa 5 (origem EI-098).
- [>] **Usar `InventoryDirectory` no monitor de estoque** — Etapa 6 (origem EI-104).
