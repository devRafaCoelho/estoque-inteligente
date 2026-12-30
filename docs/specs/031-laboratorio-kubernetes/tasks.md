# 031 — Tasks: Laboratório local de Kubernetes

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (cluster kind no Docker)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-249 |
| CA-02 | EI-249 |
| CA-03 | EI-250 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-249-kubernetes-lab` | EI-249, EI-250 | [#111](https://github.com/devRafaCoelho/estoque-inteligente/pull/111) |

---

## Implementação

- [x] **EI-249. Criar os manifestos**
  - **Atende:** CA-01, CA-02 (RF-01, RF-02, RNF-01, RNF-02)
  - **Camada:** infra
  - **Depende de:** —
  - **Problema:** Não há manifestos.
  - **Onde:** `labs/kubernetes/`
  - **Fix:** Escrever os manifestos da API e do banco.
  - **Precedente:** —
  - **Conceito:** Kubernetes — `05-docker-kubernetes.md` §5
  - **Aceite:** API pronta no cluster.
  - **Validação:** unit
  - **Teste:** `tools/kubernetes-lab.test.mjs` (criar) + cenários:
    1. Dado o cluster kind então a API fica pronta e responde pelo Service
  - **Done:** Manifestos da API e do banco em `labs/kubernetes/`.
  - **Resultado:** pass — Os testes de `kubernetes-lab.test.mjs` passaram e a API respondeu pelo Service num cluster kind. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** A startup probe protege subidas lentas da liveness probe.

- [x] **EI-250. Escrever o roteiro**
  - **Atende:** CA-03 (RF-03)
  - **Camada:** docs
  - **Depende de:** EI-249
  - **Problema:** Falta um roteiro de prática.
  - **Onde:** `labs/kubernetes/README.md`
  - **Fix:** Descrever subida, falhas, diagnóstico e limpeza.
  - **Precedente:** —
  - **Conceito:** Kubernetes — `05-docker-kubernetes.md` §5
  - **Aceite:** Falhas reproduzidas e corrigidas.
  - **Validação:** manual
  - **Teste:** Execução do roteiro + cenários:
    1. Dado uma configuração inválida ou uma imagem inexistente então o pod mostra `CrashLoopBackOff` ou `ImagePullBackOff` e volta ao normal ao reaplicar
  - **Done:** Roteiro em `labs/kubernetes/README.md` e documentação atualizada.
  - **Resultado:** pass — As duas falhas foram reproduzidas, diagnosticadas e desfeitas no cluster. Gate: `pnpm verify` passou.
  - **Achados:** Com `imagePullPolicy: Never` o erro seria `ErrImageNeverPull`.
  - **Aprendizado:** `CrashLoopBackOff` se investiga pelos logs; `ImagePullBackOff`, pelos eventos.

---

## Decisões tomadas
1. **Spec e execução no mesmo PR** — o laboratório é pequeno e isolado.

## Fora de escopo
- Kubernetes em produção, Helm e Ingress.

## Follow-ups
- —
