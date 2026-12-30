# 012 — Design: Outbox de eventos

## Estilo arquitetural
**Escolha:** evento + outbox, como infraestrutura transversal em `shared/outbox`.
**Por quê:** os efeitos da confirmação pertencem a outros módulos e toleram alguns segundos de atraso ([ADR-0010](../../adr/0010-eventos-de-dominio-com-outbox.md)).
**Por que não chamadas diretas ou emitter em memória:** a chamada direta acopla `inventory` aos efeitos, e o emitter perde eventos numa queda. **Por que não fila externa:** o volume doméstico cabe no Postgres, e o SQS custaria infraestrutura e operação.

## Estrutura

```
apps/api/src/
├── shared/outbox/
│   ├── events.ts            # formato público dos eventos (Zod)
│   ├── outbox.ts            # gravação na transação corrente
│   ├── event-consumers.ts   # registro de consumidores
│   ├── outbox-dispatcher.ts # reserva, entrega e novas tentativas
│   ├── outbox-worker.ts     # quando rodar
│   └── outbox.module.ts
├── modules/inventory/
│   ├── application/ports/event-publisher.ts
│   └── adapters/out/outbox-event-publisher.ts
└── legacy-bridge/compat/    # consumidores transitórios de gasto e alertas
```

## Modelo de domínio
- **Eventos de domínio:** `IntakeConfirmed` e `StockOutConfirmed`. `StockOutConfirmed.stockOutId` e `itemId` passam a aceitar nulo para os atalhos.
- **Eventos publicados:** mesma informação em JSON, com datas ISO 8601 e valores em centavos inteiros. `IntakeConfirmed` leva `purchaseId`, nulo quando nenhum item tem preço.
- **Invariantes:** publicar exige transação aberta; um consumidor tem nome único.

## Portas e adapters
| Porta | Tipo | Adapters |
|-------|------|----------|
| `EventPublisher` | saída | `OutboxEventPublisher`, `InMemoryEventPublisher` nos testes |

`PurchaseRecorder` e `StockAlerts` saem de `inventory`. O id reservado para o gasto é gerado pelo publicador.

## Fluxo

```mermaid
sequenceDiagram
  participant U as ConfirmIntake
  participant DB as Postgres
  participant W as OutboxWorker
  participant C as Consumidor
  U->>DB: BEGIN, saldo, movimentações, outbox_events
  U->>DB: COMMIT
  DB-->>W: aviso pós-commit
  W->>DB: reserva o evento por 60 s
  W->>DB: BEGIN, processed_events
  W->>C: handle(evento)
  W->>DB: COMMIT
  W->>DB: marca processed_at
```

## Contratos da API
Nenhuma rota nova. `IntakeConfirmResponse.purchase` mantém o formato.

## Banco
- **Migration `add_outbox`:**
  - `outbox_events`: `id`, `type`, `user_id`, `payload` (`jsonb`), `occurred_at`, `available_at`, `attempts`, `processed_at`, `failed_at`, `last_error`.
  - `processed_events`: `event_id` (FK com cascata), `consumer`, `processed_at`; chave primária `(event_id, consumer)`.
- **Índices:** `idx_outbox_events_pending` em `available_at`, parcial para pendentes, atende a reserva e o cálculo da próxima execução. `idx_outbox_events_processed_at`, parcial, atende a limpeza. `idx_outbox_events_user` atende a exclusão de conta.
- **Reserva:** um único `UPDATE` escolhe o próximo evento com `FOR UPDATE SKIP LOCKED`, soma uma tentativa e adia `available_at` em 60 s. Se o processo cair, o evento volta a ficar disponível.
- **Entrega:** para cada consumidor, uma transação insere em `processed_events` com `ON CONFLICT DO NOTHING` e executa o efeito. O monitor legado usa outra conexão; ele próprio evita alertas repetidos.
- **Novas tentativas:** espera de 2 s, dobrando até 5 min. Na oitava falha, `failed_at` é preenchido.
- **Limpeza:** até 100 eventos entregues há mais de 30 dias, no máximo uma vez por hora em cada processo.
- **Pós-commit:** `TransactionRunner.afterCommit` executa o aviso só depois do commit.

## Worker
Roda na subida e a cada aviso pós-commit, sem execuções sobrepostas no mesmo processo. Ao terminar, agenda a próxima execução para o `available_at` mais próximo; se o banco falhar, tenta de novo em 30 s. No desligamento, espera a entrega em curso. Em `NODE_ENV=test` o modo automático fica desligado e os testes chamam a entrega.

## Observabilidade
- **Logs:** `outbox.delivered`, `outbox.delivery_failed`, `outbox.dead`, `outbox.worker_failed`, com `eventId`, `type`, `consumer`, `attempts` e o nome do erro.
- **Métricas:** Etapa 8 (pendentes, atraso e falhos).

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Publicação nos casos de uso, formato dos eventos, agendamento do worker |
| integration | Atomicidade, idempotência, novas tentativas, queda, concorrência e limpeza |
| contract | Confirmações no processo único com os efeitos entregues |
| manual | Regra do lint de arquitetura, provada por `tools/arch-rules.test.mjs` |

## Conceitos aplicados
- Eventos de domínio — `04-arquitetura.md` §7 — `EventPublisher` e consumidores.
- Outbox — `07-banco-de-dados.md` §3 — gravação na mesma transação, feita pela aplicação conforme o ADR-0010.
- Transações, concorrência e índices — `07-banco-de-dados.md` §5 — `SKIP LOCKED` e índices parciais.
- Idempotência — `06-api-rest.md` §3 — `processed_events`.
- Monolito modular — `04-arquitetura.md` §7 — regra que isola `inventory`.

## Decisões
1. **Worker sob demanda, `purchase` mantido e atalhos com evento** ([ADR-0028](../../adr/0028-entrega-do-outbox-e-campo-purchase.md)).
2. **Consumidores se registram ao iniciar**, o que evita ciclos entre módulos.
3. **Evento sem consumidor é concluído**, porque publicar não depende de haver interessados.
4. **`last_error` guarda só o consumidor e o nome do erro**, para não copiar dados pessoais.
5. **Nomes dos consumidores:** `finance.record-purchase` e `notifications.refresh-alerts`.
6. **Oito tentativas** cobrem cerca de quatro minutos de falha transitória.

## Riscos
- Um gasto pode ficar parado num evento falho — o log `outbox.dead` identifica o evento, que pode ser reenfileirado no banco.
- Durante um deploy, a instância antiga ainda grava o gasto direto — a restrição única de `purchases.intake_id` e o `ON CONFLICT DO NOTHING` evitam duplicidade.
- O pool tem três conexões — o worker usa uma por vez.
