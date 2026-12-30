# 025 — Base AWS em CDK com proteção de custo

**Status:** concluída
**Contexto (módulo):** infra
**Etapa:** [9](../../05-roadmap.md#etapa-9--aws-agendamento-filas-e-segredos)
**ADRs relacionados:** [ADR-0012](../../adr/0012-aws-serverless-always-free.md), [ADR-0034](../../adr/0034-aws-agendamento-fila-e-segredos.md)

## Problema
A pasta `infra/` está vazia e não há proteção automática contra recursos pagos.

## Objetivo
Ter um app CDK verificado no CI que só aceita recursos gratuitos.

## Requisitos funcionais
- **RF-01** — Criar o app CDK em `infra/`, integrado ao `pnpm verify`.
- **RF-02** — Criar um alarme de orçamento de US$ 1, real e previsto.
- **RF-03** — Documentar a preparação da conta e o deploy.

## Regras de negócio
- —

## Requisitos não funcionais
- **RNF-01** — Recusar recursos fora da lista de permitidos e permissões amplas.

## Critérios de aceite
- **CA-01** (RF-01, RF-02) — **Dado** o app CDK **quando** sintetizado **então** há um orçamento de US$ 1 com alertas real e previsto
- **CA-02** (RNF-01) — **Dado** um recurso proibido ou permissão com `*` **quando** verificado **então** a síntese falha
- **CA-03** (RF-03) — **Dado** o README de `infra/` **quando** lido **então** explica MFA, usuário IAM, bootstrap e deploy

## Fora de escopo
- Criação da conta AWS e deploy real.

## Perguntas em aberto
- —
