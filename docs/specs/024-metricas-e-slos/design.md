# 024 — Design: Métricas, SLOs e operação do outbox

## Estilo arquitetural
Métricas em `shared/telemetry`; as de estoque saem de um decorator de `InventoryLogger`.

## Modelo de domínio
Não há.

## Contratos da API
- `POST /internal/jobs/outbox-retry` — reenfileira eventos falhos; `?eventId=` limita a um.

## Banco
Nenhuma migration.

## Observabilidade
- `http.server.request.duration`.
- `estoque.intakes.drafted`, `estoque.intakes.confirmed`, `estoque.receipts.parsed`, `estoque.nf.collections`.
- `estoque.outbox.lag`, `estoque.outbox.deliveries`, `estoque.outbox.failed`.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Métricas, detecção de correção e arquivos do Grafana |
| integration | Reprocessamento do outbox |
| manual | Grafana local |

## Conceitos aplicados
- Métricas — `08-observabilidade.md` §3
- SLI, SLO e alertas — `08-observabilidade.md` §8, §10–11

## Decisões
1. **SLOs:** 95 % das confirmações abaixo de 500 ms; mais de 90 % de sucesso na leitura de foto; menos de 5 % de respostas 5xx.
2. **Volume mínimo** antes de alertar, porque o uso doméstico gera poucas amostras.
3. **Reprocessamento manual** por uma opção do workflow de jobs, que já tem credencial OIDC.
4. **Edições salvas no rascunho** antes da confirmação não entram na taxa de correção.
5. **Aprovação** por delegação do usuário.

## Riscos
- Contadores que nascem com valor 1 podem ser subcontados por `increase()` no Prometheus. As consultas somam o valor das séries novas, e as séries conhecidas começam em zero.
