# 026 — Agendamento com EventBridge e fila do digest

**Status:** concluída
**Contexto (módulo):** infra, notifications
**Etapa:** [9](../../05-roadmap.md#etapa-9--aws-agendamento-filas-e-segredos)
**ADRs relacionados:** [ADR-0012](../../adr/0012-aws-serverless-always-free.md), [ADR-0030](../../adr/0030-gatilhos-e-agendamento-dos-alertas.md), [ADR-0034](../../adr/0034-aws-agendamento-fila-e-segredos.md)

## Problema
O digest roda em sequência numa única chamada, e uma falha individual não é repetida.

## Objetivo
Agendar os jobs pela AWS e entregar cada digest por uma fila com DLQ.

## Requisitos funcionais
- **RF-01** — Agendar os jobs às 9h20 e 18h20 de Brasília.
- **RF-02** — Listar destinatários e enviar o digest de uma pessoa por endpoints internos.
- **RF-03** — Enfileirar uma mensagem por destinatário e processá-la.
- **RF-04** — Mandar falhas persistentes para a DLQ e permitir reprocessá-las.
- **RF-05** — Desligar o cron do GitHub só quando a AWS assumir.

## Regras de negócio
- **RN-01** — Uma mensagem repetida não envia outro digest.
- **RN-02** — Mensagens com mais de 12 horas são descartadas.

## Requisitos não funcionais
- **RNF-01** — Cada Lambda tem role própria com o mínimo de permissões.

## Critérios de aceite
- **CA-01** (RF-01, RNF-01) — **Dado** a stack de jobs **quando** sintetizada **então** há um agendamento nos horários previstos e roles separadas
- **CA-02** (RF-02, RN-01) — **Dado** um destinatário **quando** processado duas vezes **então** recebe um único digest
- **CA-03** (RF-03, RN-02) — **Dado** um disparo agendado **quando** executado **então** o monitor roda e cada destinatário vira uma mensagem
- **CA-04** (RF-04) — **Dado** uma mensagem que sempre falha **quando** recebida 3 vezes **então** vai para a DLQ e pode voltar à fila
- **CA-05** (RF-05) — **Dado** `JOBS_SCHEDULER=aws` **quando** o cron dispara **então** o workflow não chama a API

## Fora de escopo
- Parse assíncrono da foto com S3.

## Perguntas em aberto
- —
