# 035 — Tasks: Fluxo de compra pela nota

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-259, EI-260 |
| CA-02 | EI-260 |
| CA-03 | EI-260 |
| CA-04 | EI-260 |
| CA-05 | EI-260 |
| CA-06 | EI-259 |
| CA-07 | EI-260 |
| CA-08 | EI-260 |
| CA-09 | EI-260 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-259, EI-260 | *(execução)* |

---

## Web

- [x] **EI-259. Modo inicial da compra**
  - **Atende:** CA-01, CA-06 (RF-01, RF-06)
  - **Camada:** web
  - **Depende de:** EI-255
  - **Problema:** A entrada abre no texto.
  - **Onde:** `intakePageConfig.ts`, `IntakePage.tsx`
  - **Fix:** Padrão foto/QR; querystring antiga escolhe o modo.
  - **Precedente:** `resolveInitialMode`
  - **Conceito:** Strategy / Adapter — `04-arquitetura.md` §7
  - **Aceite:** Sem query, o fluxo abre na nota.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/inventory/inventory.spec.ts` (estender) + cenários:
    1. Dado busca vazia então o modo inicial é photo
    2. Dado mode=text então o modo é text
  - **Done:** Modo inicial foto/QR; `mode=text` e `mode=qr` preservados.
  - **Resultado:** pass — `inventory.spec.ts` passou. `/entrada?mode=text` abriu o texto; `/entrada?mode=qr` iniciou o leitor.
  - **Achados:** —
  - **Aprendizado:** Strategy / Adapter — `04-arquitetura.md` §7 — a querystring só escolhe o modo; o parse continua nos leitores existentes.

- [x] **EI-260. Tela Comprar e preview**
  - **Atende:** CA-01 a CA-05, CA-07, CA-08, CA-09 (RF-01 a RF-07, RN-01 a RN-03, RNF-01)
  - **Camada:** web
  - **Depende de:** EI-259
  - **Problema:** QR, foto, texto e manual têm o mesmo peso.
  - **Onde:** `IntakePage.tsx`, `IntakePreviewPage.tsx`
  - **Fix:** Nota em destaque; Outras formas para texto/manual; preview no visual novo; offline recusa parse.
  - **Precedente:** `IntakePhotoPanel.tsx`
  - **Conceito:** Idempotência — `06-api-rest.md` §3
  - **Aceite:** Comprar mostra QR/foto primeiro.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado /entrada então a leitura da nota aparece antes do texto
  - **Done:** Comprar destaca QR e foto; texto e manual ficam em Outras formas; preview titulado Conferir compra.
  - **Resultado:** pass — `/entrada` mostrou QR e foto antes do texto. O cadastro manual criou o produto e o saldo só mudou depois de Confirmar no estoque.
  - **Achados:** O banco local estava sem migrations recentes; o primeiro `confirm` falhou até `prisma migrate deploy`.
  - **Aprendizado:** Idempotência — `06-api-rest.md` §3 — a confirmação do preview continua com `Idempotency-Key`.

---

## Decisões tomadas
1. **Foto é o modo padrão** — o painel de foto já contém o leitor de QR.

## Fora de escopo
- Novas UFs.

## Follow-ups
- —
