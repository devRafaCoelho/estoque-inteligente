# 028 — Tasks: App Android com Capacitor

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (emulador Android, API local e Postgres em container)
**Status geral:** em planejamento

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-234 |
| CA-02 | EI-235 |
| CA-03 | EI-236 |
| CA-04 | EI-237 |
| CA-05 | EI-238 |
| CA-06 | EI-239 |
| CA-07 | EI-239 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-234-android-app` | EI-234, EI-235, EI-236, EI-237, EI-238, EI-239 | *(execução)* |

---

## Implementação

- [ ] **EI-234. Criar o projeto Android e o build**
  - **Atende:** CA-01 (RF-01, RNF-02)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** Não há projeto Android.
  - **Onde:** `apps/web/`
  - **Fix:** Adicionar Capacitor, modo de build e script do APK.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** APK gerado.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/native.spec.ts` (criar) + cenários:
    1. Dado o build Android então usa bundle local, sem service worker, e o APK abre no emulador
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-235. Aceitar as origens do Capacitor**
  - **Atende:** CA-02 (RNF-01)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** A produção recusa a origem do app.
  - **Onde:** `apps/api/src/app.setup.ts`
  - **Fix:** Somar as origens fixas às configuradas.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** CORS liberado.
  - **Validação:** unit
  - **Teste:** `apps/api/src/cors.spec.ts` (alterar) + cenários:
    1. Dado a origem `https://localhost` então recebe a liberação de CORS
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-236. Persistir a sessão no aparelho**
  - **Atende:** CA-03 (RF-02)
  - **Camada:** web
  - **Depende de:** EI-234
  - **Problema:** `sessionStorage` se perde ao fechar.
  - **Onde:** `platform/storage/`
  - **Fix:** Adaptar Preferences com cópia em memória.
  - **Precedente:** —
  - **Conceito:** Inversão de dependência — `04-arquitetura.md` §2
  - **Aceite:** Sessão restaurada.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/native.spec.ts` (alterar) + cenários:
    1. Dado uma sessão salva então a sessão continua ativa
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-237. Capturar foto e ler QR**
  - **Atende:** CA-04 (RF-03, RN-01)
  - **Camada:** web
  - **Depende de:** EI-234
  - **Problema:** Faltam câmera e leitor nativos.
  - **Onde:** `platform/camera/` e `IntakeNfPanel`
  - **Fix:** Adaptar os plugins e limpar temporários.
  - **Precedente:** —
  - **Conceito:** Ports and Adapters — `04-arquitetura.md` §4
  - **Aceite:** Captura nativa sem sobras.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/native.spec.ts` (alterar) + cenários:
    1. Dado uma foto ou um QR então o resultado chega à tela e os temporários são apagados
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-238. Ditar por voz**
  - **Atende:** CA-05 (RF-04)
  - **Camada:** web
  - **Depende de:** EI-234
  - **Problema:** Web Speech não funciona na WebView.
  - **Onde:** `platform/voice/`
  - **Fix:** Adaptar o reconhecimento nativo.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Texto entregue.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/native.spec.ts` (alterar) + cenários:
    1. Dado uma frase ditada então o texto final é entregue
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

- [ ] **EI-239. Login Google, compartilhamento e voltar**
  - **Atende:** CA-06, CA-07 (RF-05, RF-06, RN-02)
  - **Camada:** web
  - **Depende de:** EI-234
  - **Problema:** Esses recursos falham na WebView.
  - **Onde:** `platform/social-auth/`, `platform/share/` e `platform/native.ts`
  - **Fix:** Adaptar os plugins.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Recursos nativos ligados.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/native.spec.ts` (alterar) + cenários:
    1. Dado o login Google configurado então devolve o token ou `null`
  - **Done:** *(execução)*
  - **Resultado:** *(execução)*
  - **Achados:** *(execução)*
  - **Aprendizado:** *(execução)*

---

## Decisões tomadas
1. **Um PR para as specs 028 e 029** — o push depende do projeto Android e um só PR poupa o limite diário de deploys.

## Fora de escopo
- iOS e publicação na Play Store.

## Follow-ups
- —
