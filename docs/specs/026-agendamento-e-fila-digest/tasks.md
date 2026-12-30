# 026 — Tasks: Agendamento com EventBridge e fila do digest

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (síntese do CDK, SQS emulado em container e API local)
**Status geral:** em planejamento

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-230 |
| CA-02 | EI-228 |
| CA-03 | EI-229 |
| CA-04 | EI-231 |
| CA-05 | EI-230 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-226-aws-serverless` | EI-228, EI-229, EI-230, EI-231 | *(execução)* |

---

## Implementação

- [ ] **EI-228. Expor o digest por pessoa**
  - **Atende:** CA-02 (RF-02, RN-01)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Só existe o envio em lote.
  - **Onde:** `notifications`
  - **Fix:** Adicionar os dois endpoints internos.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Envio idempotente.
  - **Validação:** integration
  - **Teste:** `apps/api/test/notification-jobs.int.spec.ts` (alterar) + cenários:
    1. Dado um destinatário então recebe um único digest
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-229. Implementar as Lambdas**
  - **Atende:** CA-03 (RF-03, RN-02)
  - **Camada:** infra
  - **Depende de:** EI-228
  - **Problema:** Faltam os handlers.
  - **Onde:** `infra/functions/`
  - **Fix:** Implementar despacho e worker.
  - **Precedente:** —
  - **Conceito:** Lambda — `01-aws.md` §9.4
  - **Aceite:** Uma mensagem por pessoa.
  - **Validação:** unit
  - **Teste:** `infra/test/functions.spec.ts` (criar) + cenários:
    1. Dado um disparo agendado então o monitor roda e cada destinatário vira uma mensagem
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-230. Montar a stack de jobs e a troca do cron**
  - **Atende:** CA-01, CA-05 (RF-01, RNF-01, RF-05)
  - **Camada:** infra
  - **Depende de:** EI-229
  - **Problema:** Faltam agendamento, filas e alarme.
  - **Onde:** `infra/lib/` e `.github/workflows/jobs.yml`
  - **Fix:** Criar a stack e condicionar o cron.
  - **Precedente:** —
  - **Conceito:** SQS e EventBridge — `01-aws.md` §4
  - **Aceite:** Stack válida.
  - **Validação:** unit
  - **Teste:** `infra/test/stacks.spec.ts` (alterar) + cenários:
    1. Dado a stack de jobs então há um agendamento nos horários previstos e roles separadas
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-231. Reprocessar a DLQ e ensaiar localmente**
  - **Atende:** CA-04 (RF-04)
  - **Camada:** infra
  - **Depende de:** EI-230
  - **Problema:** Não há como devolver mensagens nem ensaiar sem AWS.
  - **Onde:** `infra/scripts/`
  - **Fix:** Criar o redrive e um ensaio com SQS emulado.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Mensagem reprocessada.
  - **Validação:** manual
  - **Teste:** `pnpm --filter @estoque/infra rehearse` + cenários:
    1. Dado uma mensagem que sempre falha então vai para a DLQ e pode voltar à fila
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

---

## Decisões tomadas
1. **PR compartilhado com a spec 025.**

## Fora de escopo
- Parse assíncrono da foto com S3.

## Follow-ups
- —
