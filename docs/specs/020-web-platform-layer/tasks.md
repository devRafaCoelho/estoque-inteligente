# 020 — Tasks: Camada de plataforma do web

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-203 |
| CA-02 | EI-204 |
| CA-03 | EI-204 |
| CA-04 | EI-205 |
| CA-05 | EI-205 |
| CA-06 | EI-203 |
| CA-07 | EI-205 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-203-web-platform` | EI-203, EI-204, EI-205 | [#95](https://github.com/devRafaCoelho/estoque-inteligente/pull/95) |

---

## Implementação

- [x] **EI-203. Isolar armazenamento e compartilhamento**
  - **Atende:** CA-01, CA-06 (RF-01, RN-02, RF-06)
  - **Camada:** web
  - **Depende de:** EI-202
  - **Problema:** Telas usam `sessionStorage` e `navigator` direto.
  - **Onde:** `apps/web/src/platform/storage/` e `platform/share/` (novos).
  - **Fix:** Criar interfaces e implementações web.
  - **Precedente:** `utils/shopping/shoppingListShare.js`.
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Interfaces testadas.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/platform.spec.ts` (criar) + cenários:
    1. Dado um valor gravado então é devolvido, e removê-lo o apaga.
  - **Done:** Interfaces de armazenamento e compartilhamento com implementação web.
  - **Resultado:** pass — `platform.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `KeyValueStorage` e `ShareService` escondem `sessionStorage` e `navigator`; `platform/index.ts` escolhe a implementação.

- [x] **EI-204. Isolar câmera, QR e voz**
  - **Atende:** CA-02, CA-03 (RF-02, RN-01, RF-03)
  - **Camada:** web
  - **Depende de:** EI-203
  - **Problema:** ZXing e Web Speech estão nas telas.
  - **Onde:** `apps/web/src/platform/camera/` e `platform/voice/` (novos).
  - **Fix:** Mover o acesso ao dispositivo.
  - **Precedente:** `utils/speech/speechRecognition.js`.
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Interfaces testadas.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/platform.spec.ts` (estender) + cenários:
    1. Dado uma leitura de QR então a câmera é liberada.
  - **Done:** Interfaces de câmera, QR e voz.
  - **Resultado:** pass — `platform.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `CameraService` e `VoiceService` traduzem eventos do ZXing e da Web Speech para um formato próprio.

- [x] **EI-205. Isolar push e login social e proteger a fronteira**
  - **Atende:** CA-04, CA-05, CA-07 (RF-04, RF-05, RNF-01)
  - **Camada:** web
  - **Depende de:** EI-204
  - **Problema:** Push e SDKs de login estão espalhados.
  - **Onde:** `apps/web/src/platform/push/`, `platform/social-auth/` e `eslint.config.js`.
  - **Fix:** Criar as interfaces e a regra de lint.
  - **Precedente:** `services/pushNotificationService.js`.
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Acesso direto é barrado.
  - **Validação:** unit
  - **Teste:** `apps/web/src/platform/platform.spec.ts` (estender) + cenários:
    1. Dado permissão negada então informa o bloqueio.
  - **Done:** Interfaces de push e login social e regras de lint.
  - **Resultado:** pass — `platform.spec.ts` e `tools/web-source.test.mjs` passaram. Gate: `pnpm verify` passou.
  - **Achados:** As telas adotam a camada ao serem convertidas na spec 021.
  - **Aprendizado:** `GoogleAuth` tem os modos `widget` e `prompt`, para acomodar o botão do Google na web e o fluxo nativo.

---

## Decisões tomadas
1. **Um PR para a spec** — as tasks formam uma entrega única e poupam o limite diário de deploys.

## Fora de escopo
- Implementações nativas — Etapa 10.

## Follow-ups
- —
