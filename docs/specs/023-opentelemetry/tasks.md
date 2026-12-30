# 023 — Tasks: Traces com OpenTelemetry e Sentry na API

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres e Grafana em container)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-217 |
| CA-02 | EI-218 |
| CA-03 | EI-218 |
| CA-04 | EI-219 |
| CA-05 | EI-220 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-217-opentelemetry` | EI-217, EI-218, EI-219, EI-220 | [#100](https://github.com/devRafaCoelho/estoque-inteligente/pull/100) |

---

## Implementação

- [x] **EI-217. Iniciar o OpenTelemetry**
  - **Atende:** CA-01 (RF-01, RNF-01, RNF-02)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Não há exportação de telemetria.
  - **Onde:** `apps/api/src/shared/telemetry/` (novo) e `shared/config`.
  - **Fix:** Ler a configuração, carregar o SDK sob demanda e encerrá-lo no desligamento.
  - **Precedente:** —
  - **Conceito:** OpenTelemetry — `08-observabilidade.md` §5
  - **Aceite:** Telemetria opcional.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/telemetry/telemetry.spec.ts` (criar) + cenários:
    1. Dado a telemetria desligada então nenhum exportador é criado
  - **Done:** Configuração `telemetry`, carga tardia do SDK em `telemetry.ts` e envio final no desligamento.
  - **Resultado:** pass — `telemetry.spec.ts` passou, com exportação OTLP real para um servidor local. Gate: `pnpm verify` passou.
  - **Achados:** Os tipos do React 19 trazidos pelo Prisma Studio quebravam o typecheck do web quando içados; um override fixa a versão 18.
  - **Aprendizado:** O SDK 3 do OpenTelemetry JS usa `TracerProvider` com opções em objeto.

- [x] **EI-218. Rastrear HTTP, banco e serviços externos**
  - **Atende:** CA-02, CA-03 (RF-02, RN-01, RF-03)
  - **Camada:** api
  - **Depende de:** EI-217
  - **Problema:** Não se vê onde o tempo é gasto.
  - **Onde:** `apps/api/src/shared/telemetry/`, `shared/logging`, `shared/database` e clientes externos.
  - **Fix:** Abrir spans e correlacionar logs.
  - **Precedente:** —
  - **Conceito:** Logs e traces — `08-observabilidade.md` §2, §4
  - **Aceite:** Um trace por requisição.
  - **Validação:** integration
  - **Teste:** `apps/api/test/telemetry.int.spec.ts` (criar) + cenários:
    1. Dado uma requisição que consulta o banco e a IA então os spans de banco e IA pertencem ao trace da requisição, sem dados sensíveis
  - **Done:** Spans HTTP, de banco, IA e SEFAZ; `traceId` e `spanId` nos logs.
  - **Resultado:** pass — `telemetry.int.spec.ts` passou, inclusive com upload de foto. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Encerrar o span em `close` mantém o contexto para o log escrito em `finish`.

- [x] **EI-219. Propagar o trace pelo outbox**
  - **Atende:** CA-04 (RF-04)
  - **Camada:** api
  - **Depende de:** EI-218
  - **Problema:** A entrega perde a origem.
  - **Onde:** `apps/api/src/shared/outbox/`.
  - **Fix:** Guardar `trace_parent` e continuar o trace.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Entrega no mesmo trace.
  - **Validação:** integration
  - **Teste:** `apps/api/test/telemetry.int.spec.ts` (alterar) + cenários:
    1. Dado um evento gravado numa requisição então o span da entrega continua o trace de origem
  - **Done:** Coluna `trace_parent` e span `outbox.deliver` filho do trace de origem.
  - **Resultado:** pass — `telemetry.int.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** O worker precisa sair do contexto da requisição que o acordou.

- [x] **EI-220. Enviar erros ao Sentry**
  - **Atende:** CA-05 (RF-05, RN-01)
  - **Camada:** api
  - **Depende de:** EI-218
  - **Problema:** Erros inesperados só aparecem no log.
  - **Onde:** `apps/api/src/shared/telemetry/error-reporter.ts` (novo) e filtro de erros.
  - **Fix:** Enviar envelopes limpos com o trace id.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Erro ligado ao trace.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/telemetry/error-reporter.spec.ts` (criar) + cenários:
    1. Dado um erro inesperado então o Sentry recebe o erro com o trace id e sem dados pessoais
  - **Done:** `ErrorReporter` envia envelopes limpos ao Sentry, com limite por minuto.
  - **Resultado:** pass — `error-reporter.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Remover a mensagem antes de ler a pilha evita quadros falsos.

---

## Decisões tomadas
1. **Um PR para a spec** — as tasks formam uma entrega única e poupam o limite diário de deploys.

## Fora de escopo
- Traces iniciados no navegador.

## Follow-ups
- —
