# 031 — Laboratório local de Kubernetes

**Status:** concluída
**Contexto (módulo):** infra (laboratório)
**Etapa:** [Lab](../../05-roadmap.md#laboratório--kubernetes-local-opcional)
**ADRs relacionados:** [ADR-0014](../../adr/0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md), [ADR-0021](../../adr/0021-migrations-na-subida-do-container.md)

## Problema
O roadmap prevê praticar Kubernetes, mas não há manifestos nem roteiro.

## Objetivo
Rodar a imagem da API num cluster local e praticar o diagnóstico de falhas comuns.

## Requisitos funcionais
- **RF-01** — Subir a API e um PostgreSQL descartável com Deployment, Service, ConfigMap e Secret.
- **RF-02** — Configurar probes de liveness e readiness.
- **RF-03** — Guiar a simulação e o diagnóstico de `CrashLoopBackOff` e `ImagePullBackOff`.

## Regras de negócio
- —

## Requisitos não funcionais
- **RNF-01** — Os segredos são gerados na hora e não ficam no repositório.
- **RNF-02** — O laboratório não altera a API nem o deploy de produção.

## Critérios de aceite
- **CA-01** (RF-01, RF-02) — **Dado** o cluster kind **quando** os manifestos são aplicados **então** a API fica pronta e responde pelo Service
- **CA-02** (RNF-01, RNF-02) — **Dado** o repositório **quando** verificado **então** os manifestos têm os objetos esperados e nenhum segredo
- **CA-03** (RF-03) — **Dado** uma configuração inválida ou uma imagem inexistente **quando** aplicada **então** o pod mostra `CrashLoopBackOff` ou `ImagePullBackOff` e volta ao normal ao desfazer a mudança

## Fora de escopo
- Kubernetes em produção, Helm e Ingress.

## Perguntas em aberto
- —
