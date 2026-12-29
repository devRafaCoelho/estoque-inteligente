# ADR-0013 — Observabilidade com pino, OpenTelemetry, Grafana Cloud e Sentry

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
Hoje há logs com Winston e nada mais: sem traces, métricas ou alertas. Problemas da IA (itens errados) e de portais da SEFAZ são invisíveis. Há objetivo de praticar os três pilares de observabilidade.

## Decisão
- **Logs** estruturados em JSON com **pino** (`nestjs-pino`), com id de correlação em toda requisição e propagado para jobs e eventos.
- **Traces e métricas** com **OpenTelemetry** (instrumentação de HTTP, Prisma e chamadas externas), exportados via OTLP para o **Grafana Cloud** (plano gratuito).
- **Erros** no **Sentry** (API e web), ligados ao trace id.
- Métricas de negócio desde o início: entradas por origem, **taxa de correção no preview**, falhas de parse por UF.
- SLOs simples com alertas por e-mail (Etapa 8).

## Alternativas consideradas
- **Datadog / New Relic** — completos, mas pagos após o trial.
- **Stack própria (Prometheus, Loki, Tempo)** — exige servidor ligado; o Grafana Cloud oferece a mesma stack gerenciada.
- **Só logs** — não mostra onde está a lentidão nem a qualidade da IA.

## Consequências
- Positivas: OpenTelemetry é padrão aberto (trocar de destino não muda o código); métricas de negócio mostram se o produto funciona.
- Negativas: cotas e retenção curtas no plano gratuito; instrumentação adiciona dependências.
- Revisitar se: as cotas do Grafana Cloud forem atingidas.
