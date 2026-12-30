# 028 — Tasks: App Android com Capacitor

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (emulador Android, API local e Postgres em container)
**Status geral:** concluído em 2026-12-29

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
| `feat/ei-234-android-app` | EI-234, EI-235, EI-236, EI-237, EI-238, EI-239 | [#107](https://github.com/devRafaCoelho/estoque-inteligente/pull/107) |

---

## Implementação

- [x] **EI-234. Criar o projeto Android e o build**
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
  - **Done:** Capacitor 8, projeto `apps/web/android/`, modo `android` do Vite e script `build:android`.
  - **Resultado:** pass — Os testes de `native.spec.ts` passaram. O APK abriu no emulador e o bundle web saiu sem plugins. Gate: `pnpm verify` passou.
  - **Achados:** O leitor de QR exige Android 8 (API 26) ou superior.
  - **Aprendizado:** —

- [x] **EI-235. Aceitar as origens do Capacitor**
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
  - **Done:** Origens do Capacitor somadas às de `CORS_ORIGIN`.
  - **Resultado:** pass — Os testes de `cors.spec.ts` passaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-236. Persistir a sessão no aparelho**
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
  - **Done:** Sessão em Preferences com cópia em memória. Falhas de rede na abertura não apagam mais a sessão.
  - **Resultado:** pass — Os testes de `native.spec.ts` passaram. A sessão sobreviveu ao fechamento forçado no emulador. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Um cache em memória adapta um armazenamento assíncrono a uma interface síncrona.

- [x] **EI-237. Capturar foto e ler QR**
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
  - **Done:** Câmera e leitor de QR nativos, com limpeza dos temporários por `DeviceSupportPlugin`.
  - **Resultado:** pass — Os testes de `native.spec.ts` passaram. No emulador, a imagem chegou à API sem deixar temporários e o leitor abriu e foi cancelado. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-238. Ditar por voz**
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
  - **Done:** Ditado nativo, uma frase por toque.
  - **Resultado:** pass — Os testes de `native.spec.ts` passaram. No emulador, o reconhecedor pediu permissão, ouviu e informou a ausência de fala. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-239. Login Google, compartilhamento e voltar**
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
  - **Done:** Login Google, compartilhamento, links externos e botão voltar.
  - **Resultado:** pass — Os testes de `native.spec.ts` passaram. No emulador, o fluxo nativo do Google abriu e o voltar fechou diálogos e navegou. Gate: `pnpm verify` passou.
  - **Achados:** O login Google completo depende de um Client ID Android no Google Cloud.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Um PR para as specs 028 e 029** — o push depende do projeto Android e um só PR poupa o limite diário de deploys.

## Fora de escopo
- iOS e publicação na Play Store.

## Follow-ups
- —
