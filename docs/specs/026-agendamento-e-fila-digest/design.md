# 026 — Design: Agendamento com EventBridge e fila do digest

## Estilo arquitetural
Lambdas finas em `infra/functions/`; regras em `RunNotificationJobs`.

## Modelo de domínio
Não há.

## Contratos da API
- `POST /internal/jobs/email-digest/recipients` — ids dos destinatários.
- `POST /internal/jobs/email-digest/recipients/:userId` — digest de uma pessoa; falha responde 5xx.

## Banco
Nenhuma migration.

## Observabilidade
- Logs JSON nas Lambdas e alarme para mensagens nas DLQs.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Stack e handlers |
| integration | Endpoints do digest |
| manual | Fluxo completo com SQS emulado |

## Conceitos aplicados
- SQS e EventBridge — `01-aws.md` §4, §9.8–9.11
- Lambda — `01-aws.md` §9.4
- CloudWatch — `01-aws.md` §9.12

## Decisões
1. **O endpoint em lote continua** para o GitHub Actions.
2. **Resposta parcial de lote** no worker.
3. **No máximo 2 workers** simultâneos, para poupar a API.
4. **Aprovação** por delegação do usuário.

## Riscos
- A partida a frio do Render exige prazo longo na Lambda agendada.
