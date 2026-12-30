# 027 — Tasks: Segredos da API no SSM Parameter Store

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (síntese do CDK, SQS emulado em container e API local)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-232 |
| CA-02 | EI-232 |
| CA-03 | EI-233 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-226-aws-serverless` | EI-232 | [#104](https://github.com/devRafaCoelho/estoque-inteligente/pull/104) |
| `docs/ei-233-close-stage-9` | EI-233 | [#105](https://github.com/devRafaCoelho/estoque-inteligente/pull/105) |

---

## Implementação

- [x] **EI-232. Gerenciar e sincronizar segredos**
  - **Atende:** CA-01, CA-02 (RF-01, RN-01, RF-02, RN-02)
  - **Camada:** infra
  - **Depende de:** EI-231
  - **Problema:** Não há ferramenta para os segredos.
  - **Onde:** `infra/scripts/secrets.ts`
  - **Fix:** Implementar `set`, `list` e `sync`.
  - **Precedente:** —
  - **Conceito:** SSM — `01-aws.md` §6
  - **Aceite:** Sincronização segura.
  - **Validação:** unit
  - **Teste:** `infra/test/secrets.spec.ts` (criar) + cenários:
    1. Dado um segredo então vira `SecureString` e o valor não aparece na saída
  - **Done:** Script `secrets` com `set`, `list` e `sync`.
  - **Resultado:** pass — `secrets.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Mostrar o plano antes de gravar evita trocas acidentais.

- [x] **EI-233. Encerrar a Etapa 9**
  - **Atende:** CA-03 (RF-03)
  - **Camada:** docs
  - **Depende de:** EI-232
  - **Problema:** A documentação está desatualizada.
  - **Onde:** `docs/` e READMEs
  - **Fix:** Atualizar status, arquitetura, roadmap e aprendizado.
  - **Precedente:** EI-225.
  - **Conceito:** —
  - **Aceite:** Etapa 9 concluída.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos + cenários:
    1. Dado a documentação então a Etapa 9 consta como encerrada
  - **Done:** Status, arquitetura, deploy, roadmap, aprendizado e READMEs atualizados.
  - **Resultado:** pass — Leitura dos documentos confirmou o encerramento, com o deploy real pendente. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **PR compartilhado** para o código e outro para encerrar a etapa.

## Fora de escopo
- Leitura do SSM na subida da API.

## Follow-ups
- —
