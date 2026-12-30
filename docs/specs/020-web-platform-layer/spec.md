# 020 — Camada de plataforma do web

**Status:** concluída
**Contexto (módulo):** web (plataforma)
**Etapa:** [7](../../05-roadmap.md#etapa-7--web-em-typescript-com-contratos)
**ADRs relacionados:** [ADR-0007](../../adr/0007-app-nativo-com-capacitor.md), [ADR-0009](../../adr/0009-imagem-do-cupom-nao-e-persistida.md), [ADR-0031](../../adr/0031-organizacao-do-web-e-cliente-tipado.md)

## Problema
As telas acessam diretamente APIs do navegador que não funcionam, ou funcionam de outro modo, no app Android.

## Objetivo
Isolar armazenamento, câmera e QR, voz, push, login social e compartilhamento atrás de interfaces com implementação web.

## Requisitos funcionais
- **RF-01** — Armazenamento da sessão atrás de uma interface.
- **RF-02** — Leitura de QR e preparo da foto atrás de uma interface.
- **RF-03** — Reconhecimento de voz atrás de uma interface.
- **RF-04** — Inscrição de push atrás de uma interface.
- **RF-05** — Login social do Google e da Apple atrás de uma interface.
- **RF-06** — Cópia, compartilhamento e abertura de links atrás de uma interface.

## Regras de negócio
- **RN-01** — A foto do cupom continua só em memória.
- **RN-02** — Na web, o token continua em `sessionStorage`.

## Requisitos não funcionais
- **RNF-01** — O lint impede o acesso direto a esses recursos fora de `platform/`.

## Critérios de aceite
- **CA-01** (RF-01, RN-02) — **Dado** um valor gravado **quando** lido pela interface **então** é devolvido, e removê-lo o apaga.
- **CA-02** (RF-02, RN-01) — **Dado** uma leitura de QR **quando** é interrompida **então** a câmera é liberada.
- **CA-03** (RF-03) — **Dado** um navegador sem reconhecimento de voz **quando** a interface é consultada **então** informa indisponibilidade.
- **CA-04** (RF-04) — **Dado** permissão negada **quando** o push é consultado **então** informa o bloqueio.
- **CA-05** (RF-05) — **Dado** um login social **quando** concluído **então** devolve a credencial no formato comum.
- **CA-06** (RF-06) — **Dado** a área de transferência indisponível **quando** copio um texto **então** a alternativa é usada.
- **CA-07** (RNF-01) — **Dado** uma feature que acessa `sessionStorage` **quando** o lint roda **então** falha.

## Fora de escopo
- Implementações nativas — Etapa 10.

## Perguntas em aberto
- —
