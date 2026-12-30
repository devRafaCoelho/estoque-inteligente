# 021 — Tasks: Conversão das features do web

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** em planejamento

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-206 |
| CA-02 | EI-207 |
| CA-03 | EI-208 |
| CA-04 | EI-209 |
| CA-05 | EI-210 |
| CA-06 | EI-211 |
| CA-07 | EI-212 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-206-web-features` | EI-206, EI-207, EI-208, EI-209, EI-210, EI-211, EI-212 | *(execução)* |

---

## Implementação

- [ ] **EI-206. Converter conta, autenticação e casa**
  - **Atende:** CA-01 (RF-01, RN-02)
  - **Camada:** web
  - **Depende de:** EI-205
  - **Problema:** A área segue em JavaScript.
  - **Onde:** `apps/web/src/features/account/` (novo).
  - **Fix:** Converter, trocar Yup por Zod e oferecer a exclusão de conta.
  - **Precedente:** `apps/web/src/shared/`.
  - **Conceito:** —
  - **Aceite:** Nenhum JavaScript na área e `tsc` limpo.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/account/account.spec.ts` (criar) + cenários:
    1. Dado a tela da conta então a conta é excluída e a sessão termina.
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-207. Converter entrada e baixa**
  - **Atende:** CA-02 (RF-02, RN-03)
  - **Camada:** web
  - **Depende de:** EI-205
  - **Problema:** A área segue em JavaScript.
  - **Onde:** `apps/web/src/features/inventory/` (novo).
  - **Fix:** Mover e converter telas, componentes e regras.
  - **Precedente:** `apps/web/src/shared/`.
  - **Conceito:** Idempotência — `06-api-rest.md` §3
  - **Aceite:** Nenhum JavaScript na área e `tsc` limpo.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/api-client/idempotency.spec.ts` (criar) + cenários:
    1. Dado um preview então a mesma chave é enviada.
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-208. Converter produtos**
  - **Atende:** CA-03 (RF-03, RN-01)
  - **Camada:** web
  - **Depende de:** EI-205
  - **Problema:** A área segue em JavaScript.
  - **Onde:** `apps/web/src/features/catalog/` (novo).
  - **Fix:** Converter e trocar escritas diretas de saldo por rascunhos.
  - **Precedente:** `apps/web/src/shared/`.
  - **Conceito:** —
  - **Aceite:** Nenhum JavaScript na área e `tsc` limpo.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/catalog/catalog.spec.ts` (criar) + cenários:
    1. Dado um produto então um rascunho é aberto e o saldo só muda após confirmar.
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-209. Converter a lista de compras**
  - **Atende:** CA-04 (RF-04)
  - **Camada:** web
  - **Depende de:** EI-205
  - **Problema:** A área segue em JavaScript.
  - **Onde:** `apps/web/src/features/shopping/` (novo).
  - **Fix:** Mover e converter telas, componentes e regras.
  - **Precedente:** `apps/web/src/shared/`.
  - **Conceito:** —
  - **Aceite:** Nenhum JavaScript na área e `tsc` limpo.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/shopping/shopping.spec.ts` (criar) + cenários:
    1. Dado um item da lista então a marcação é gravada; a lista compartilhada não mostra "undefined".
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-210. Converter financeiro, notificações, painel e assistente**
  - **Atende:** CA-05 (RF-05)
  - **Camada:** web
  - **Depende de:** EI-205
  - **Problema:** A área segue em JavaScript.
  - **Onde:** `apps/web/src/features/*/` (novo).
  - **Fix:** Mover e converter telas, componentes e regras.
  - **Precedente:** `apps/web/src/shared/`.
  - **Conceito:** —
  - **Aceite:** Nenhum JavaScript na área e `tsc` limpo.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/notifications/notifications.spec.ts` e `assistant/assistant.spec.ts` (criar) + cenários:
    1. Dado os testes legados dessas áreas então continuam passando.
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-211. Montar `app/` e remover o JavaScript**
  - **Atende:** CA-06 (RF-06, RNF-01)
  - **Camada:** web
  - **Depende de:** EI-210
  - **Problema:** Restam a casca e os arquivos temporários.
  - **Onde:** `apps/web/src/app/` (novo).
  - **Fix:** Converter inicialização, rotas, layout e service worker.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Só TypeScript.
  - **Validação:** unit
  - **Teste:** `tools/web-source.test.mjs` (criar) + cenários:
    1. Dado o código do web então não há JavaScript nem Yup.
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

---

## Validação

- [ ] **EI-212. Validar o web convertido no navegador**
  - **Atende:** CA-07 (RF-01, RF-02, RF-03, RF-04, RF-05)
  - **Camada:** web
  - **Depende de:** EI-211
  - **Problema:** O compilador não prova os fluxos.
  - **Onde:** Web local.
  - **Fix:** Percorrer cadastro, produtos, entrada, baixa, lista, alertas, chat e conta.
  - **Precedente:** EI-197.
  - **Conceito:** —
  - **Aceite:** Fluxos funcionam.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador + cenários:
    1. Dado o web local então todos funcionam.
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

---

## Decisões tomadas
1. **Um único PR** — as áreas dependem umas das outras e separar exigiria mais arquivos temporários.

## Fora de escopo
- Redesenho das telas.

## Follow-ups
- —
