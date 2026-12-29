# 011 — Design: Confirmação idempotente

## Estilo arquitetural
**Escolha:** hexagonal, com os efeitos externos atrás de portas transitórias.
**Por quê:** confirmar é a operação em que as invariantes dos agregados, o saldo e os outros contextos se encontram. O caso de uso coordena, e os agregados decidem.
**Por que não camadas:** reproduziria o `IntakeConfirmService`, com regra, SQL e financeiro juntos. **Por que não outbox agora:** ele é o tema da Etapa 5, e a resposta atual precisa do gasto na hora ([ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)). A idempotência fica em `shared/idempotency`, por ser um mecanismo transversal.

## Estrutura

```
apps/api/src/
├── modules/inventory/
│   ├── application/use-cases/       # ConfirmIntake, ConfirmStockOut
│   ├── application/ports/           # + PurchaseRecorder, IdempotencyGuard
│   └── adapters/out/                # adaptador para shared/idempotency
├── shared/idempotency/              # leitura do header, hash e armazenamento
└── legacy-bridge/compat/purchase-recorder.ts
```

## Modelo de domínio
- **Agregados:** `Intake`, `StockOut` e `StockBalance`.
- **Value objects:** `Quantity` e `Money`.
- **Invariantes:** as da spec 008.
- **Eventos de domínio:** o gasto é montado a partir de `IntakeConfirmed`. Na Etapa 5, o mesmo evento passa a ir para o outbox.

## Portas e adapters

| Porta | Tipo | Adapters |
|-------|------|----------|
| `PurchaseRecorder` | saída | `CompatPurchaseRecorder`, na mesma transação |
| `IdempotencyGuard` | saída | adaptador sobre `shared/idempotency` |
| `ProductCatalog` | saída | ampliado com `prepareIntake` |
| `StockAlerts` | saída | o da spec 010 |

`CatalogDirectoryService` ganha `prepareIntake(scope, items)`, que pega o lock de nomes, resolve cada item por id ou nome, cria os que faltam com saldo zero e devolve os ids. A atualização de unidade, categoria e preço acontece depois que as linhas estão travadas, por `applyIntakeDetails`.

## Fluxo

```mermaid
sequenceDiagram
  participant C as Cliente
  participant U as ConfirmIntake
  participant DB as Postgres
  participant K as catalog
  C->>U: POST confirm + Idempotency-Key
  U->>DB: BEGIN e reserva da chave
  alt chave já concluída
    DB-->>U: resposta guardada
    U-->>C: 200 repetido
  else chave nova
    U->>DB: trava o rascunho
    U->>K: lock de nomes e resolução dos produtos
    U->>DB: trava produtos em ordem de id
    U->>DB: saldo, movimentações, gasto, estado confirmed
    U->>DB: grava a resposta e COMMIT
    U-->>C: 200
  end
```

## Contratos da API

| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| POST | `/api/intakes/:id/confirm` | `IntakeConfirmRequest` | `IntakeConfirmResponse` | 400, 404, 422 | sim, com `Idempotency-Key` |
| POST | `/api/stock-outs/:id/confirm` | `StockOutConfirmRequest` | `StockOutConfirmResponse` | 400, 404, 422 | sim, com `Idempotency-Key` |

- `IntakeConfirmResponse` = `{ intake, products, purchase }`; `StockOutConfirmResponse` = `{ stockOut, products }`. `products` mantém um elemento por item aplicado, na ordem dos itens.
- `purchasedAt` aceita data ou data e hora ISO 8601.
- O header é documentado no OpenAPI. O CORS do Nest já reflete os headers pedidos no preflight, e `Idempotent-Replayed` entra em `exposedHeaders`.

## Banco
- **Migration `add_idempotency_keys`:** `user_id` (FK `users`, cascata), `key`, `request_hash`, `status_code`, `response` (`jsonb`), `created_at`, `expires_at`. Chave primária `(user_id, key)`.
- **Migration `drop_stock_intakes_media_url`:** remove a coluna, num PR separado e posterior à spec 009.
- **Índices:** a chave primária atende a busca. `idx_idempotency_keys_expires_at` atende a limpeza das vencidas.
- **Idempotência na mesma transação:**
  1. Apagar até 100 chaves vencidas.
  2. `INSERT … ON CONFLICT (user_id, key) DO NOTHING`. Uma segunda transação com a mesma chave espera aqui até a primeira terminar.
  3. Se a linha já existe, comparar o hash e devolver a resposta ou recusar.
  4. Executar a confirmação e gravar a resposta antes do commit. Uma falha desfaz também a reserva.
- **Hash:** SHA-256 de método, caminho e corpo validado, serializado com as chaves em ordem.
- **Ordem dos locks:** chave → rascunho → nomes do catálogo → produtos por id. A transição final ainda usa `WHERE status = 'draft'`.
- **Itens repetidos** do mesmo produto são aplicados em sequência sobre o saldo corrente.

## Saída do legado
Saem `intakeRoutes`, `stockOutRoutes`, os controllers, `IntakeConfirmService`, `StockOutConfirmService`, os repositórios de entrada e baixa, `draftDocument.js` e os schemas correspondentes. A verificação de que o assistente nunca confirma, hoje em `proposeIntake.test.mjs`, passa a ser garantida pela ponte, que só expõe a criação de rascunhos.

## Observabilidade
- **Logs:** `inventory.intake_confirmed`, `inventory.stock_out_confirmed` (ids e contagens), `idempotency.replayed`, `idempotency.mismatch`, `inventory.alerts_failed`. A chave não é registrada.
- **Métricas:** Etapa 8 (p95 de `confirm`).

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Casos de uso com adapters em memória e hash canônico |
| integration | Atomicidade, concorrência real, idempotência, expiração e remoção da coluna |
| contract | As duas rotas no processo único, incluindo o gasto lido pelo financeiro legado |
| browser | Confirmação de entrada e de baixa no web local |

## Conceitos aplicados
- Idempotência — `06-api-rest.md` §3 — `Idempotency-Key`.
- Status codes — `06-api-rest.md` §4 — respostas de repetição e de reuso indevido.
- Transações, isolamento e concorrência — `07-banco-de-dados.md` §5 — reserva atômica da chave e ordem dos locks.
- Transações no ORM e migrations — `07-banco-de-dados.md` §4 — transação entre módulos e expand/contract.
- Eventos de domínio — `04-arquitetura.md` §7 — `IntakeConfirmed` como fonte do gasto.

## Decisões
1. **Chave opcional** até a Etapa 7 ([ADR-0027](../../adr/0027-idempotency-key-opcional-durante-a-migracao.md)).
2. **Rascunho já encerrado continua `400`**, e não `409`, porque o ADR-0020 manda manter os status do legado.
3. **A requisição concorrente espera** em vez de receber `409`. Como tudo cabe numa transação curta, esperar entrega a resposta certa sem obrigar o cliente a tentar de novo.
4. **Reuso indevido da chave responde `422`**, como no rascunho da IETF sobre esse header.
5. **A idempotência envolve o caso de uso**, e não um interceptor HTTP, para participar da mesma transação.
6. **O gasto usa a loja do rascunho** quando o corpo não a informa e liga cada linha ao produto resolvido, inclusive os recém-criados.
7. **Notas das movimentações por origem** ("Entrada por foto", "Entrada por nota fiscal"…). O legado gravava sempre "Entrada por texto".
8. **`availableQty` e `warning`** gravados na confirmação refletem o saldo real daquele momento.
9. **Limpeza oportunista** das chaves vencidas, sem agendador.
10. **`media_url` sai nesta spec**, depois que nenhum código em produção a usa. Antes do merge, conferir que a coluna está vazia em produção.

## Riscos
- Um cupom muito grande pode se aproximar do prazo de 15 s da transação — leituras e inserções em lote e limite de 200 itens; medir com 200 itens no teste de integração.
- Deadlock com operações do catálogo — a ordem segue a do catálogo (nomes antes das linhas), e o catálogo não trava rascunhos.
- Um rollback no Render para uma versão anterior à spec 009 falharia sem `media_url` — a remoção vai num PR próprio, no fim da etapa.
- Na Etapa 5, o campo `purchase` precisará de uma decisão — registrada no ADR-0025.
