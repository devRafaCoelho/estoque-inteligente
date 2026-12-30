# 029 — Tasks: Push nativo com FCM

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (emulador Android, API local e Postgres em container)
**Status geral:** em planejamento

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-240 |
| CA-02 | EI-241 |
| CA-03 | EI-241 |
| CA-04 | EI-242 |
| CA-05 | EI-243 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-234-android-app` | EI-240, EI-241, EI-242 | *(execução)* |
| `docs/ei-243-close-stage-10` | EI-243 | *(execução)* |

---

## Implementação

- [ ] **EI-240. Registrar aparelhos**
  - **Atende:** CA-01 (RF-01, RN-01)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Só há inscrições de navegador.
  - **Onde:** `notifications`, contratos e migration
  - **Fix:** Criar tabela, repositório e rotas.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Registro idempotente.
  - **Validação:** integration
  - **Teste:** `apps/api/test/notifications.int.spec.ts` (alterar) + cenários:
    1. Dado um aparelho então o push liga e desliga
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-241. Enviar pelo FCM**
  - **Atende:** CA-02, CA-03 (RF-02, RN-02, RNF-01)
  - **Camada:** api
  - **Depende de:** EI-240
  - **Problema:** Não há canal FCM.
  - **Onde:** `notifications/adapters/out/channels/`
  - **Fix:** Criar `FcmChannel` e o gateway HTTP v1.
  - **Precedente:** `WebPushChannel`.
  - **Conceito:** Ports and Adapters — `04-arquitetura.md` §4
  - **Aceite:** Envio e limpeza.
  - **Validação:** unit
  - **Teste:** `fcm-gateway.spec.ts` (criar) + cenários:
    1. Dado um alerta permitido então chega ao FCM e aparelhos expirados são removidos
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-242. Ligar o push no app e validar no emulador**
  - **Atende:** CA-04 (RF-03, RN-03)
  - **Camada:** web
  - **Depende de:** EI-241
  - **Problema:** O app não recebe push.
  - **Onde:** `platform/push/` e `MyAccountPage`
  - **Fix:** Adaptar o plugin e rotear o registro.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Push nativo ligado.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/native.spec.ts` (alterar) + cenários:
    1. Dado o app com Firebase então o token é obtido ou descartado
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-243. Documentar e encerrar a Etapa 10**
  - **Atende:** CA-05 (RF-04)
  - **Camada:** docs
  - **Depende de:** EI-242
  - **Problema:** Falta o guia do Android.
  - **Onde:** `apps/web/ANDROID.md` e `docs/`
  - **Fix:** Escrever o guia e atualizar a documentação.
  - **Precedente:** EI-233.
  - **Conceito:** —
  - **Aceite:** Etapa 10 concluída.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos + cenários:
    1. Dado a documentação então explica o APK, o Google e o Firebase, e encerra a Etapa 10
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

---

## Decisões tomadas
1. **PR compartilhado** para o código e outro para encerrar a etapa.

## Fora de escopo
- Criação do projeto Firebase.

## Follow-ups
- —
