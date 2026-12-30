# 024 — Métricas, SLOs e operação do outbox

**Status:** concluída
**Contexto (módulo):** shared, inventory
**Etapa:** [8](../../05-roadmap.md#etapa-8--observabilidade-completa)
**ADRs relacionados:** [ADR-0013](../../adr/0013-observabilidade.md), [ADR-0033](../../adr/0033-telemetria-explicita-e-opcional.md)

## Problema
Não há como acompanhar latência, qualidade da leitura de compras nem eventos parados no outbox.

## Objetivo
Medir o comportamento técnico e de negócio, definir SLOs com alertas e permitir reprocessar eventos.

## Requisitos funcionais
- **RF-01** — Medir latência e erros HTTP.
- **RF-02** — Medir entradas por origem, correções no preview, resultado da leitura de foto e falhas de nota por UF.
- **RF-03** — Medir o atraso e as falhas do outbox.
- **RF-04** — Reprocessar eventos falhos do outbox.
- **RF-05** — Oferecer painel, SLOs e alertas versionados.
- **RF-06** — A documentação reflete o fim da Etapa 8.

## Regras de negócio
- **RN-01** — Reprocessar não repete efeitos já aplicados.
- **RN-02** — Uma entrada interpretada conta como corrigida quando nome, quantidade, unidade, categoria, vínculo ou conjunto de itens muda.

## Requisitos não funcionais
- **RNF-01** — Medir o outbox não acorda o banco ocioso.
- **RNF-02** — Atributos de métricas não usam ids.

## Critérios de aceite
- **CA-01** (RF-01, RNF-02) — **Dado** uma requisição **quando** concluída **então** a duração é registrada com o modelo da rota e o status
- **CA-02** (RF-02, RN-02) — **Dado** uma entrada por texto alterada no preview **quando** confirmada **então** conta como corrigida
- **CA-03** (RF-03, RNF-01) — **Dado** um evento entregue **quando** concluído **então** o atraso é registrado
- **CA-04** (RF-04, RN-01) — **Dado** um evento falho **quando** reprocessado **então** volta à fila e é entregue uma vez
- **CA-05** (RF-05) — **Dado** os arquivos do Grafana **quando** verificados **então** usam só métricas emitidas pela API
- **CA-06** (RF-06) — **Dado** a documentação **quando** lida **então** a Etapa 8 consta como encerrada

## Fora de escopo
- Criação das contas no Grafana Cloud e no Sentry.

## Perguntas em aberto
- —
