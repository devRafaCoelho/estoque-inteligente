# Observabilidade

Painel e alertas do Grafana versionados ([ADR-0033](../docs/adr/0033-telemetria-explicita-e-opcional.md)).

| Arquivo          | Conteúdo                                      |
| ---------------- | --------------------------------------------- |
| `dashboard.json` | SLOs, API, entradas de estoque, outbox e logs |
| `alerts.json`    | Regras de alerta, cada uma com o que fazer    |

## SLOs

| Objetivo                                   | Janela do alerta | Volume mínimo |
| ------------------------------------------ | ---------------- | ------------- |
| 95 % das confirmações abaixo de 500 ms     | 24 h             | 10            |
| Mais de 90 % de sucesso na leitura de foto | 24 h             | 5             |
| Menos de 5 % de respostas 5xx              | 1 h              | 20            |

Também há alertas para eventos parados no outbox e para entregas com mais de 5 minutos de atraso.

As consultas somam o valor das séries que nasceram dentro da janela. Só com `increase()`, o primeiro evento de cada série se perderia, o que pesa com pouco tráfego e com a API reiniciando.

## Local

```bash
docker compose --profile observability up -d grafana
node tools/publish-observability.mjs
```

Defina `OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318` em `apps/api/.env` e abra <http://localhost:3000>. Para achar uma requisição, cole o `X-Request-Id` na busca do Tempo em **Explore** ou filtre os logs no Loki:

```text
{service_name="estoque-inteligente-api"} | trace_id="<id>"
```

## Grafana Cloud

1. Crie uma conta gratuita e, em **OpenTelemetry**, copie o endpoint OTLP e o token.
2. No Render, defina `OTEL_EXPORTER_OTLP_ENDPOINT` e `OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic%20<credencial>`.
3. Crie uma service account com permissão de edição e publique:

```bash
GRAFANA_URL=https://<stack>.grafana.net GRAFANA_TOKEN=<token> node tools/publish-observability.mjs
```

`GRAFANA_DATASOURCE_UID` escolhe outra fonte Prometheus. Configure o destino das notificações em **Alerting → Contact points**.

## Reprocessar o outbox

Corrija a causa e execute o workflow **Jobs** no GitHub com a opção `outbox-retry`. Informe `event_id` para um único evento. Efeitos já aplicados não se repetem.
