# 008 — Design: Domínio do estoque

## Estilo arquitetural
**Escolha:** hexagonal com DDD tático.
**Por quê:** o estoque tem invariantes que se repetem em vários fluxos (ciclo do rascunho, saldo não negativo, saída acima do saldo) e, nas próximas specs, integrações com IA e com cinco portais da SEFAZ. É o caso previsto no [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), e o critério de pronto da etapa pede domínio testado sem banco.
**Por que não camadas:** foi o arranjo do legado, em que a mesma regra de rascunho e de saldo se espalhou por quatro serviços e só pode ser testada com banco. **Por que não event sourcing ou CQRS completo:** o volume é doméstico e o razão em `stock_movements` já explica o saldo. Reconstruir o estado a partir de eventos custaria caro sem resolver um problema atual.

## Estrutura

```
apps/api/src/modules/inventory/
├── inventory-ledger.module.ts       # saldo, razão e estimativa; não depende de catalog
├── domain/
│   ├── quantity.ts                  # VO Quantity
│   ├── money.ts                     # VO Money
│   ├── scope.ts                     # InventoryScope
│   ├── draft-status.ts              # transições comuns
│   ├── intake.ts                    # agregado Intake + IntakeItem
│   ├── stock-out.ts                 # agregado StockOut + StockOutItem
│   ├── stock-balance.ts             # StockBalance e StockMovement
│   ├── consumption-estimate.ts      # estimativa e quantidade sugerida
│   ├── events.ts                    # IntakeConfirmed, StockOutConfirmed
│   └── errors.ts
├── application/
│   ├── ports/                       # interfaces e tokens de injeção
│   └── use-cases/                   # ApplyStockChanges, EstimateConsumption…
└── adapters/
    ├── in/                          # fachadas para outros módulos
    └── out/persistence/             # Prisma
```

`inventory.module.ts`, com controllers e integrações, surge na spec 009.

## Modelo de domínio
- **Agregados:**
  - `Intake` (raiz) com `IntakeItem`. Métodos `draft`, `edit`, `confirm`, `cancel` e `restore` (reidratação).
  - `StockOut` (raiz) com `StockOutItem`. Mesmos métodos; `confirm` recebe os saldos atuais.
  - `StockBalance` representa o saldo de um produto. `increase` e `decrease` devolvem o novo saldo e a `StockMovement` correspondente.
- **Value objects:**
  - `Quantity(value, unit)`, guardada internamente em milésimos inteiros. A lista de unidades fica no domínio, e um teste confere que ela é igual à de `packages/contracts`.
  - `Money`, em centavos inteiros e BRL. `multiply(quantity)` calcula em inteiros e arredonda meio centavo para cima.
  - `InventoryScope { userId, householdId }`, estruturalmente igual ao `HouseholdScope`, que o domínio não pode importar.
- **Invariantes:** as transições de RN-03 a RN-05; saldo nunca negativo; toda variação por entrada ou saída tem movimentação.
- **Eventos de domínio:** `IntakeConfirmed { intakeId, userId, householdId, storeName, purchasedAt, items }` e `StockOutConfirmed { stockOutId, userId, householdId, items }`, devolvidos por `confirm`. Não são publicados nesta etapa.
- **Erros:** classes próprias (`IntakeNotDraftError`, `EmptyConfirmationError`, `InsufficientStockError`…). A tradução para HTTP entra com as rotas.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> draft: editar
  draft --> confirmed: confirmar
  draft --> cancelled: cancelar
  confirmed --> [*]
  cancelled --> [*]
```

## Portas e adapters

| Porta | Tipo | Adapters |
|-------|------|----------|
| `StockLedger` | saída | `PrismaStockLedger`; `InMemoryStockLedger` nos testes |
| `UnitOfWork` | saída | adaptador sobre `TransactionRunner` |
| `Clock` | saída | relógio do sistema; relógio fixo nos testes |

As fachadas de entrada são `ProductStockAdapter`, que implementa `ProductStock` do catálogo, e `InventoryDirectory`, o serviço público de estimativas.

**Composição:** `InventoryLedgerModule` não importa `CatalogModule`. Assim o catálogo pode importá-lo para obter `PRODUCT_STOCK`, e o módulo completo da spec 009 pode importar os dois sem ciclo. `CompatProductStock` é removido.

**Injeção:** casos de uso são classes comuns, sem decorators, montadas com `useFactory` no módulo Nest. Os tokens das portas são `Symbol` declarados junto das interfaces.

## Contratos da API
Nenhuma rota nova. `GET /api/products/:id` mantém o contrato e passa a incluir movimentações de todos os membros.

## Banco
- **Migration `add_stock_balance_audit`:** cria `stock_balance_audits` (`id`, `product_id`, `quantity_before`, `quantity_after`, `actor_id`, `origin`, `changed_at`) e as triggers. A tabela tem modelo no Prisma, porque o teste de baseline exige um modelo por tabela.
- **Índices:** `idx_stock_balance_audits_product (product_id, changed_at DESC)` atende a consulta do histórico de um produto. O histórico e a estimativa usam o índice existente `idx_stock_movements_product`.
- **Transação e concorrência** (`READ COMMITTED`):
  1. Travar as linhas envolvidas com `SELECT … WHERE id = ANY($ids) AND <escopo> AND deleted_at IS NULL ORDER BY id FOR NO KEY UPDATE`. A ordem fixa evita deadlock, e `NO KEY UPDATE` não bloqueia inserções que só referenciam o produto.
  2. O domínio decide sobre o saldo travado.
  3. Gravar com atualização relativa (`quantity = quantity + $delta`) e inserir as movimentações.
  O lock sozinho já evitaria o lost update. Ele é necessário porque a decisão de aceitar ou zerar uma saída depende do saldo atual e fica no domínio. A escrita relativa mantém a regra do projeto e protege mesmo se um chamador esquecer o lock.
- **Triggers:**
  - `trg_products_audit_balance`, `AFTER UPDATE OF quantity` quando o valor muda e `AFTER INSERT` quando o saldo inicial é maior que zero. Fica no banco para alcançar também o legado e qualquer escrita manual.
  - `actor_id` e `origin` vêm de `set_config('estoque.actor_id', …, true)` e `set_config('estoque.audit_origin', …, true)`, definidos na mesma transação. O escopo local à transação funciona com o pooler do Neon. Sem esses valores, `actor_id` fica nulo e `origin` vale `unattributed`.
  - `trg_stock_balance_audits_immutable` recusa `UPDATE` e `DELETE`. A única exceção é a remoção em cascata quando a linha do produto é apagada fisicamente, o que a aplicação não faz.
- **Origens:** `initial`, `correction` nesta spec; `intake`, `stock_out`, `quick_consume` e `quick_mark_out` nas seguintes.

## Observabilidade
- **Logs:** nenhum novo nesta spec; os casos de uso de saldo rodam dentro de operações que já registram o próprio evento.
- **Métricas:** Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Value objects, agregados, saldo, estimativa e casos de uso com adapters em memória |
| integration | Concorrência real com transações paralelas, rollback, triggers de auditoria, histórico da casa e contagem de consultas |
| contract | Os testes existentes do catálogo continuam passando |
| e2e | `apiFlow.test.mjs` sem mudanças |

## Conceitos aplicados
- Hexagonal — `04-arquitetura.md` §4 — separação entre domínio, portas e adapters.
- Inversão de dependência — `04-arquitetura.md` §2 — casos de uso recebem portas montadas no módulo.
- DDD (agregado, value object, linguagem ubíqua) — `04-arquitetura.md` §7 — `Intake`, `StockOut`, `Quantity` e `Money`.
- Transações e concorrência — `07-banco-de-dados.md` §5 — lock ordenado e atualização relativa.
- Triggers de auditoria — `07-banco-de-dados.md` §3 — `stock_balance_audits`.
- Fronteiras do monolito modular — `04-arquitetura.md` §7 — divisão de colunas com `catalog`.

## Decisões
1. **Divisão da etapa.** Esta spec entrega a base; 009 e 010 entregam os rascunhos; 011 entrega as duas confirmações. Os rascunhos usam as mesmas tabelas, então o legado continua confirmando-os no intervalo.
2. **Unidades diferentes.** `Quantity` recusa misturar unidades. Para preservar o comportamento do legado, os casos de uso aplicam o número informado na unidade do produto, num único ponto explícito. Na entrada, a unidade do produto passa a ser a do item, como hoje.
3. **Arredondamento de dinheiro.** O cálculo inteiro pode diferir em um centavo do legado, que usava ponto flutuante.
4. **Histórico da casa inteira.** O acesso já é verificado no produto, então filtrar de novo pela pessoa só escondia parte do que explica o saldo. Isso encerra a decisão 7 da spec 007.
5. **Correção de saldo continua sem movimentação**, conforme o ADR-0023. A auditoria cobre essa lacuna sem mudar o histórico exibido.
6. **Estimativa portada sem ajustes de fórmula.** O cálculo usa `number`, por ser estatística aproximada; a quantidade sugerida sai como `Quantity`.
7. **Janela da estimativa.** Considera as 100 saídas mais recentes de cada produto. O legado olhava as 100 movimentações mais recentes de qualquer tipo.
8. **Identificadores** dos agregados e itens são gerados com `crypto.randomUUID()`, disponível globalmente, sem import.
9. **Sem retenção para a auditoria.** O volume doméstico é de poucas linhas por dia.

## Riscos
- O teste de baseline espera que nenhuma tabela nova surja depois da adoção — passa a conferir que as tabelas originais foram preservadas.
- Esquecer de informar o autor numa escrita nova — só `PrismaStockLedger` grava saldo, e ele exige autor e origem.
- O monitor legado ainda estima por pessoa até a Etapa 6 — diferença restrita a casas com mais de um membro.
- Uma trigger com defeito bloquearia escritas de saldo — coberta por testes de integração e pelo e2e.
