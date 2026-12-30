# 022 — Fim das exceções da migração

**Status:** concluída
**Contexto (módulo):** inventory, catalog, shared
**Etapa:** [7](../../05-roadmap.md#etapa-7--web-em-typescript-com-contratos)
**ADRs relacionados:** [ADR-0028](../../adr/0028-entrega-do-outbox-e-campo-purchase.md), [ADR-0030](../../adr/0030-gatilhos-e-agendamento-dos-alertas.md), [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md)

## Problema
A API ainda mantém exceções criadas só para o web legado.

## Objetivo
Remover essas exceções e encerrar a Etapa 7.

## Requisitos funcionais
- **RF-01** — Erros saem sem `error` e `details`, com extensões tipadas.
- **RF-02** — Rotas de produto recusam `quantity`.
- **RF-03** — `consume` e `mark-out` são removidas.
- **RF-04** — `confirm` exige `Idempotency-Key`.
- **RF-05** — A documentação reflete o fim da Etapa 7.

## Regras de negócio
- **RN-01** — Movimentações e eventos antigos continuam legíveis.

## Requisitos não funcionais
- **RNF-01** — Nenhuma migration destrutiva.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** um erro de nota fiscal **quando** respondido **então** traz `code` e `fallback` no topo e não traz `error` nem `details`.
- **CA-02** (RF-02) — **Dado** um cadastro ou edição com `quantity` **quando** enviado **então** recebe `422`.
- **CA-03** (RF-03) — **Dado** as rotas de atalho **quando** chamadas **então** respondem `404`.
- **CA-04** (RF-04) — **Dado** uma confirmação sem chave **quando** enviada **então** recebe `422` e o saldo não muda.
- **CA-05** (RF-05, RN-01, RNF-01) — **Dado** a documentação **quando** lida **então** a Etapa 7 consta como encerrada.

## Fora de escopo
- Rascunho próprio de ajuste de saldo.

## Perguntas em aberto
- —
