# 024 — Tasks: Métricas, SLOs e operação do outbox

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres e Grafana em container)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-221 |
| CA-02 | EI-221 |
| CA-03 | EI-222 |
| CA-04 | EI-222 |
| CA-05 | EI-223, EI-224 |
| CA-06 | EI-225 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-221-metrics-and-slos` | EI-221, EI-222, EI-223, EI-224 | [#101](https://github.com/devRafaCoelho/estoque-inteligente/pull/101) |
| `docs/ei-225-close-stage-8` | EI-225 | [#102](https://github.com/devRafaCoelho/estoque-inteligente/pull/102) |

---

## Implementação

- [x] **EI-221. Medir HTTP e estoque**
  - **Atende:** CA-01, CA-02 (RF-01, RNF-02, RF-02, RN-02)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Faltam métricas.
  - **Onde:** `apps/api/src/shared/telemetry/` e `inventory`.
  - **Fix:** Registrar histograma HTTP e contadores de negócio.
  - **Precedente:** —
  - **Conceito:** Métricas — `08-observabilidade.md` §3
  - **Aceite:** Métricas emitidas.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/inventory/adapters/out/metered-inventory-logger.spec.ts` (criar) + cenários:
    1. Dado uma requisição então a duração é registrada com o modelo da rota e o status
  - **Done:** Histograma HTTP, `MeteredInventoryLogger` e `wasCorrected` no domínio.
  - **Resultado:** pass — `metered-inventory-logger.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** O decorator mede o negócio sem levar telemetria aos casos de uso.

- [x] **EI-222. Medir e reprocessar o outbox**
  - **Atende:** CA-03, CA-04 (RF-03, RNF-01, RF-04, RN-01)
  - **Camada:** api
  - **Depende de:** EI-221
  - **Problema:** Eventos falhos exigem SQL manual.
  - **Onde:** `apps/api/src/shared/outbox/` e workflow de jobs.
  - **Fix:** Medir atraso e criar o endpoint de reprocessamento.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Evento reprocessado.
  - **Validação:** integration
  - **Teste:** `apps/api/test/outbox-retry.int.spec.ts` (criar) + cenários:
    1. Dado um evento entregue então o atraso é registrado
  - **Done:** Métricas do outbox, `POST /internal/jobs/outbox-retry` e opção no workflow de jobs.
  - **Resultado:** pass — `outbox-retry.int.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Um gauge alimentado em memória não acorda o banco.

- [x] **EI-223. Versionar painel, SLOs e alertas**
  - **Atende:** CA-05 (RF-05)
  - **Camada:** infra
  - **Depende de:** EI-222
  - **Problema:** As métricas não têm onde ser vistas.
  - **Onde:** `observability/` (novo).
  - **Fix:** Criar painel, regras de alerta e script de publicação.
  - **Precedente:** —
  - **Conceito:** SLI, SLO e alertas — `08-observabilidade.md` §8, §10–11
  - **Aceite:** Arquivos consistentes.
  - **Validação:** unit
  - **Teste:** `tools/observability.test.mjs` (criar) + cenários:
    1. Dado os arquivos do Grafana então usam só métricas emitidas pela API
  - **Done:** `observability/dashboard.json`, `alerts.json` e `tools/publish-observability.mjs`.
  - **Resultado:** pass — `observability.test.mjs` passou; as cinco regras foram avaliadas sem erro no Grafana local. Gate: `pnpm verify` passou.
  - **Achados:** As consultas passaram a contar séries novas.
  - **Aprendizado:** Com pouco tráfego, `increase()` sozinho esconde quase tudo.

- [x] **EI-224. Validar no Grafana local**
  - **Atende:** CA-05 (RF-05)
  - **Camada:** infra
  - **Depende de:** EI-223
  - **Problema:** É preciso ver o caminho completo.
  - **Onde:** Grafana local.
  - **Fix:** Gerar tráfego e localizar trace e log pelo id.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Trace e log encontrados.
  - **Validação:** manual
  - **Teste:** Roteiro no Grafana local + cenários:
    1. Dado um erro então o trace e o log são achados pelo `X-Request-Id`.
  - **Done:** Tráfego gerado contra a API local com `grafana/otel-lgtm`.
  - **Resultado:** pass — Um erro 500 provocado foi achado no Tempo e no Loki pelo `X-Request-Id`, e o painel mostrou os dados. Gate: `pnpm verify` passou.
  - **Achados:** A tabela do span vinha de uma subconsulta; agora vale a do nível externo.
  - **Aprendizado:** O mesmo id nas três fontes encurta a investigação.

---

## Encerramento

- [x] **EI-225. Encerrar a Etapa 8**
  - **Atende:** CA-06 (RF-06)
  - **Camada:** docs
  - **Depende de:** EI-224
  - **Problema:** A documentação precisa refletir o fim da etapa.
  - **Onde:** `docs/` e READMEs.
  - **Fix:** Atualizar status, arquitetura, roadmap e aprendizado.
  - **Precedente:** EI-216.
  - **Conceito:** —
  - **Aceite:** Etapa 8 concluída.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos + cenários:
    1. Dado a documentação então a Etapa 8 consta como encerrada
  - **Done:** Status, arquitetura, banco, roadmap, aprendizado, regras e README atualizados.
  - **Resultado:** pass — Leitura dos documentos confirmou a Etapa 8 encerrada. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Dois PRs** — um para a implementação e outro para encerrar a etapa.

## Fora de escopo
- Criação das contas no Grafana Cloud e no Sentry.

## Follow-ups
- —
