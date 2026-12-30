# 016 — Design: Módulo de notificações

## Estilo arquitetural
**Escolha:** hexagonal, com ênfase nas portas de saída.
**Por quê:** o mesmo alerta segue por canais diferentes (in-app, Web Push, e-mail e, na Etapa 10, FCM), e as regras de geração precisam de teste sem banco nem rede.
**Por que não camadas:** o service ficaria acoplado à biblioteca de push e ao e-mail, como no legado. **Por que não DDD completo:** uma notificação quase não tem ciclo de vida; as regras cabem em funções puras do domínio.

## Estrutura

```
modules/notifications/
├── notifications.module.ts
├── notifications-data.module.ts     # persistência sem depender de account
├── domain/                          # regras de alerta, lembretes, silêncio, digest
├── application/
│   ├── ports/
│   ├── dispatcher.ts                # entrega pelos canais
│   └── use-cases/
└── adapters/
    ├── in/                          # HTTP, jobs, outbox e fachada pública
    └── out/                         # persistência, canais e outros módulos
```

## Modelo de domínio
- Entidades: `Notification` e `PushSubscription`.
- Value objects: `QuietHours` (início, fim e fuso) e `NudgeWindow` (1 a 30 dias).
- Regras: `planAlerts` recebe produtos, estimativas, preferências e alertas recentes e devolve os novos alertas.
- Eventos consumidos: `IntakeConfirmed`, `StockOutConfirmed` e `CatalogChanged`.

## Portas e adapters
| Porta | Tipo | Adapters |
|-------|------|----------|
| `NotificationChannel` | saída | `InAppChannel`, `WebPushChannel`, `EmailChannel` |
| `NotificationRepository` | saída | `PrismaNotificationRepository` |
| `PushSubscriptionRepository` | saída | `PrismaPushSubscriptionRepository` |
| `Recipients` | saída | `AccountRecipients`, sobre `AccountDirectoryService` |
| `StockSource` | saída | `InventoryStockSource`, sobre `CatalogDirectoryService` e `InventoryDirectory` |
| `UnitOfWork`, `Clock`, `NotificationsLogger` | saída | adapters sobre `shared/` |

Entradas: `NotificationsController`, `NotificationJobsController`, `AlertsConsumer` e `NotificationsFacade`.

Cada canal declara quando atua: `immediate` grava junto com a avaliação, `after_commit` envia o push e `digest` envia o resumo. `NotificationsDataModule` fornece a `account` a leitura e a remoção de inscrições sem criar ciclo.

## Contratos da API
| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/api/notifications` | `NotificationListQuery` | `NotificationListResponse` | 401, 422 | — |
| GET | `/api/notifications/unread-count` | — | `NotificationUnreadCountResponse` | 401 | — |
| POST | `/api/notifications/read-all` | — | `NotificationReadAllResponse` | 401 | sim |
| POST | `/api/notifications/:id/read` | — | `NotificationResponse` | 401, 404 | sim |
| GET | `/api/notifications/push/config` | — | `PushConfigResponse` | 401 | — |
| POST | `/api/notifications/push/subscribe` | `PushSubscribeRequest` | `PushConfigResponse` | 401, 422 | sim |
| POST | `/api/notifications/push/unsubscribe` | `PushUnsubscribeRequest` | `PushConfigResponse` | 401, 422 | sim |
| POST | `/internal/jobs/stock-monitor` | — | contagens | 401, 503 | sim, pela janela de 72 h |
| POST | `/internal/jobs/email-digest` | — | contagens | 401, 503 | sim, pela reserva |

Schemas em `packages/contracts/src/notification.ts`. A listagem ganha `cursor` e `nextCursor`, ambos aditivos.

## Banco
- Migrations e índices: nenhum. `idx_notifications_user` atende listagem e deduplicação.
- Transação / concorrência: `pg_advisory_xact_lock` por pessoa na avaliação; alertas gravados num único `INSERT`. O digest é reservado com `UPDATE` condicional em `user_preferences.last_email_digest_at`, por `account`.
- Triggers / views: nenhuma.

## Agendamento
`.github/workflows/jobs.yml` roda às 12:20 e 21:20 UTC (9h20 e 18h20 em Brasília) e aceita disparo manual. `tools/run-jobs.mjs` acorda a API por `/health` e chama os dois jobs. O guard fica em `shared/internal-jobs`.

## Observabilidade
- Logs: `notifications.created`, `notifications.evaluation_failed`, `notifications.push_failed`, `notifications.job_finished`.
- Métricas: Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Regras do domínio, casos de uso com adapters em memória, canais e guard |
| integration | Repositórios, concorrência e número de comandos |
| contract | Rotas públicas e jobs |
| manual | Workflow de agendamento |
| browser | Alertas no web local, no fim da etapa |

## Conceitos aplicados
- Hexagonal de saída — `04-arquitetura.md` §4 — portas de canal e de dados.
- Adapter — `04-arquitetura.md` §7 — canais in-app, Web Push e e-mail.
- Segurança de endpoints internos — `06-api-rest.md` §8 — guard dos jobs.
- Concorrência — `07-banco-de-dados.md` §5 — lock por pessoa e reserva do digest.

## Decisões
1. **Gatilhos e autenticação dos jobs** conforme o [ADR-0030](../../adr/0030-gatilhos-e-agendamento-dos-alertas.md).
2. **Última baixa do escopo.** O lembrete geral considera baixas de qualquer membro da casa, como as estimativas de `inventory` já fazem.
3. **Fuso inválido** cai em `America/Sao_Paulo`, em vez de interromper a avaliação.
4. **Falha numa conta** não interrompe o job das demais e aparece nas contagens.
5. **`web-push`** é a mesma biblioteca usada pelo legado.
6. **Aprovação.** A spec foi aprovada por delegação do usuário, que pediu para seguir sem perguntas.

## Riscos
- Chaves VAPID inválidas derrubariam a subida — o push fica indisponível e um aviso vai para o log.
- O cron do GitHub pode ser desativado — a reavaliação na leitura mantém os alertas no app.
