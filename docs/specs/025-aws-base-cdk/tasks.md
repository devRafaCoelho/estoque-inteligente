# 025 — Tasks: Base AWS em CDK com proteção de custo

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (síntese do CDK, SQS emulado em container e API local)
**Status geral:** em planejamento

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-226 |
| CA-02 | EI-227 |
| CA-03 | EI-227 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-226-aws-serverless` | EI-226, EI-227 | *(execução)* |

---

## Implementação

- [ ] **EI-226. Criar o app CDK e o orçamento**
  - **Atende:** CA-01 (RF-01, RF-02)
  - **Camada:** infra
  - **Depende de:** —
  - **Problema:** Não há app CDK.
  - **Onde:** `infra/`
  - **Fix:** Criar o pacote e a stack de orçamento.
  - **Precedente:** —
  - **Conceito:** IaC — `01-aws.md` §9.7
  - **Aceite:** Orçamento sintetizado.
  - **Validação:** unit
  - **Teste:** `infra/test/stacks.spec.ts` (criar) + cenários:
    1. Dado o app CDK então há um orçamento de US$ 1 com alertas real e previsto
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-227. Barrar recursos pagos e documentar**
  - **Atende:** CA-02, CA-03 (RNF-01, RF-03)
  - **Camada:** infra
  - **Depende de:** EI-226
  - **Problema:** Um recurso pago poderia passar.
  - **Onde:** `infra/lib/guardrails.ts` e `infra/README.md`
  - **Fix:** Verificar o template e escrever o guia.
  - **Precedente:** —
  - **Conceito:** IAM e menor privilégio — `01-aws.md` §1
  - **Aceite:** Recursos proibidos recusados.
  - **Validação:** unit
  - **Teste:** `infra/test/guardrails.spec.ts` (criar) + cenários:
    1. Dado um recurso proibido ou permissão com `*` então a síntese falha
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

---

## Decisões tomadas
1. **Um PR para as specs 025 a 027** — compartilham a mesma stack e poupam o limite diário de deploys.

## Fora de escopo
- Criação da conta AWS e deploy real.

## Follow-ups
- —
