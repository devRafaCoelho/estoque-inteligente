# ADR-0033 — Telemetria explícita com OpenTelemetry, ligada só quando configurada

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [023](../specs/023-opentelemetry/spec.md)

## Contexto
O [ADR-0013](./0013-observabilidade.md) escolheu OpenTelemetry, Grafana Cloud e Sentry. A API é um módulo ES, roda com pouca CPU e memória no Render Free e lida com dados sensíveis em URLs (chaves de nota fiscal, tokens de compartilhamento) e em mensagens de erro. Ainda não há contas no Grafana Cloud nem no Sentry.

## Decisão
1. **Instrumentação explícita.** Os spans nascem em pontos conhecidos: um middleware HTTP, o driver do Postgres usado pelo Prisma, os clientes de IA e da SEFAZ e a entrega do outbox. O código depende só de `@opentelemetry/api`, por meio de `shared/telemetry`.
2. **Opcional.** O SDK e os exportadores OTLP/HTTP só são carregados com `OTEL_EXPORTER_OTLP_ENDPOINT`. Traces, métricas e logs vão para o mesmo destino. Falhas de exportação não afetam as requisições.
3. **Lista de permitidos.** Spans levam o modelo da rota, a operação e a tabela do SQL, o serviço externo e códigos de falha. Não levam caminho real, query string, parâmetros, corpo nem mensagem de erro. `traceparent` recebido de clientes públicos é ignorado.
4. **Correlação.** Com a telemetria ligada, o `X-Request-Id` gerado é o próprio trace id, e todo log traz `traceId` e `spanId`. O outbox guarda o `traceparent` de origem, e a entrega continua o mesmo trace.
5. **Métricas de negócio no adapter.** Saem dos eventos que `InventoryLogger` já recebe, então os casos de uso não conhecem telemetria. Atributos têm poucos valores possíveis.
6. **Sentry pelo protocolo de envelope.** A API envia erros inesperados diretamente à API HTTP do Sentry, só com tipo, mensagem limpa, pilha, rota e ids de correlação.
7. **Painel e alertas como código** em `observability/`, publicados por script. Localmente, a imagem `grafana/otel-lgtm` recebe os mesmos dados.
8. **Outbox operável.** Eventos falhos voltam à fila por um endpoint interno, e o atraso é medido sem consultas periódicas ao banco.

## Alternativas consideradas
- **Instrumentação automática do OpenTelemetry** — cobre mais com menos código, mas em módulos ES exige ganchos de carga, pesa na subida e grava URLs completas por padrão.
- **`@prisma/instrumentation`** — mostra detalhes internos do Prisma; o driver do Postgres basta para ver tempo e operação.
- **SDK oficial do Sentry na API** — mais completo, mas instala instrumentação própria e exige filtrar o que ele coleta.
- **Manter logs só no Render** — economiza cota, mas separa o log do trace.
- **Montar painel e alertas à mão no Grafana** — mais rápido uma vez e impossível de revisar ou reproduzir.

## Consequências
- Positivas: nenhum dado sensível sai por padrão; custo zero quando desligado; um único id liga resposta, log, trace e erro.
- Negativas / custos aceitos: trechos não instrumentados ficam invisíveis; o envio ao Sentry é código próprio; sem contas configuradas, a produção continua só com logs.
- O que faria revisitar a decisão: a instrumentação manual deixar lacunas frequentes ou o envio ao Sentry precisar de recursos do SDK.
