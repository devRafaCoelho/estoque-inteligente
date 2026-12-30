# 028 — App Android com Capacitor

**Status:** concluída
**Contexto (módulo):** web (platform)
**Etapa:** [10](../../05-roadmap.md#etapa-10--app-android-com-capacitor)
**ADRs relacionados:** [ADR-0007](../../adr/0007-app-nativo-com-capacitor.md), [ADR-0009](../../adr/0009-imagem-do-cupom-nao-e-persistida.md), [ADR-0035](../../adr/0035-app-android-e-push-fcm.md)

## Problema
O app só roda no navegador, e a camada `platform/` tem apenas implementações web.

## Objetivo
Gerar um APK com o mesmo código do web e recursos nativos.

## Requisitos funcionais
- **RF-01** — Gerar o APK com um comando, a partir de um bundle local.
- **RF-02** — Manter a sessão entre aberturas do app.
- **RF-03** — Capturar a foto e ler o QR com recursos nativos.
- **RF-04** — Ditar texto com o reconhecimento de voz nativo.
- **RF-05** — Entrar com o Google pelo seletor nativo.
- **RF-06** — Compartilhar e abrir links externos com recursos nativos, e tratar o botão voltar.

## Regras de negócio
- **RN-01** — Arquivos temporários da foto são apagados do aparelho.
- **RN-02** — Links compartilhados apontam para o endereço público do web.

## Requisitos não funcionais
- **RNF-01** — A API aceita as origens do Capacitor no CORS.
- **RNF-02** — Plugins nativos só são importados em `platform/` e ficam fora do bundle web.

## Critérios de aceite
- **CA-01** (RF-01, RNF-02) — **Dado** o build Android **quando** gerado **então** usa bundle local, sem service worker, e o APK abre no emulador
- **CA-02** (RNF-01) — **Dado** a origem `https://localhost` **quando** faz uma requisição **então** recebe a liberação de CORS
- **CA-03** (RF-02) — **Dado** uma sessão salva **quando** o app é reaberto **então** a sessão continua ativa
- **CA-04** (RF-03, RN-01) — **Dado** uma foto ou um QR **quando** capturados **então** o resultado chega à tela e os temporários são apagados
- **CA-05** (RF-04) — **Dado** uma frase ditada **quando** reconhecida **então** o texto final é entregue
- **CA-06** (RF-05) — **Dado** o login Google configurado **quando** concluído ou cancelado **então** devolve o token ou `null`
- **CA-07** (RF-06, RN-02) — **Dado** um compartilhamento **quando** feito no app **então** usa a origem pública e trata o cancelamento

## Fora de escopo
- iOS e publicação na Play Store.
- Login da Apple no Android e abertura de links do web dentro do app.

## Perguntas em aberto
- —
