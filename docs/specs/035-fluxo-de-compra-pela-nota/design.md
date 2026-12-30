# 035 — Design: Fluxo de compra pela nota

## Estilo arquitetural
**Escolha:** a feature `inventory` no web só reorganiza a jornada. Parse, rascunho e confirmação continuam nos casos de uso hexagonais da API.
**Por quê:** o motor já existe; o atrito é a ordem das opções na tela.
**Por que não um fluxo novo na API:** QR, foto, texto e manual já geram o mesmo agregado `Intake`.

## Modelo de domínio
`Intake` (rascunho → preview → confirmado) permanece. A origem (`nf`, `receipt_photo`, texto, manual) não muda.

## Contratos da API
Nenhuma rota nova. Continuam parse de QR, parse de foto, parse de texto, criação manual, preview e `confirm` com `Idempotency-Key`.

## Banco
Nenhuma migration.

## Observabilidade
- A métrica de entradas por origem passa a refletir o uso real depois do redesign; sem instrumento novo.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | modo inicial; fallback QR → foto; querystring legada |
| browser / device | CA-01 a CA-07 e CA-09; câmera real no Android quando o APK estiver instalado |

## Conceitos aplicados
- Strategy / Adapter — `04-arquitetura.md` §7 — leitores por UF e câmera via `platform/`.
- Idempotência — `06-api-rest.md` §3 — confirmação do preview.

## Decisões
1. **Tela Comprar** — visor/ação de QR em destaque; botão de foto logo abaixo; rascunhos; link Outras formas.
2. **Foto** — mesma captura de hoje (`platform/camera`), com compressão e descarte.
3. **Formulário** — o cadastro `/produtos/novo` entra em Outras formas; depois de criar o produto com quantidade, o saldo ainda passa pelo rascunho/preview já exigido.
4. **Preview** — mesma rota `/entrada/:id/preview`, visual alinhado ao shell.

## Riscos
- QR no navegador desktop pode ser menos natural — manter upload/colagem da chave se já existir; se não existir, a foto e o texto cobrem o desktop.
- NFC-e sem QR legível — a foto continua sendo a saída.
