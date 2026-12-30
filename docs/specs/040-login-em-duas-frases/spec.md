# 040 — Login em duas frases

**Status:** concluída
**Contexto (módulo):** conta
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md)

## Problema
O login ainda mostra o título numa frase só: “Tudo o que tem em casa, num só lugar.” No desktop, título e apoio ficam alinhados à esquerda. Falta o recorte em duas frases curtas, centralizadas, com o apoio também centralizado e quebrado em mais de uma linha.

## Objetivo
Abrir o login e ler duas frases curtas no centro, com o texto de apoio centralizado e quebrado em linhas.

## Requisitos funcionais
- **RF-01** — O login mostra o título em duas frases curtas, cada uma na sua linha: “Tudo o que tem na sua casa.” e “Num só lugar.”
- **RF-02** — No login, título e texto de apoio ficam centralizados no toque e no desktop.
- **RF-03** — O texto de apoio do login aparece centralizado e com quebra de linha.

## Regras de negócio
- **RN-01** — O fluxo de login (e-mail/senha, Google e Apple) permanece o mesmo.
- **RN-02** — Cadastro, esqueci a senha e nova senha mantêm os títulos e o alinhamento atuais.

## Requisitos não funcionais
- **RNF-01** — Título e apoio continuam em Comic Neue e Nunito, no tema escuro.
- **RNF-02** — A entrada suave e o respeito a `prefers-reduced-motion` da spec 038 permanecem.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** o login aberto **quando** leio o título **então** vejo “Tudo o que tem na sua casa.” numa linha e “Num só lugar.” na linha seguinte, sem a frase única antiga.
- **CA-02** (RF-02) — **Dado** o login em 390 px e em 1280 px **quando** meço o título **então** o bloco do título está centralizado na coluna do formulário, com folga de até 8 px.
- **CA-03** (RF-02, RF-03) — **Dado** o login em 390 px e em 1280 px **quando** leio o apoio **então** ele está centralizado e ocupa pelo menos duas linhas.
- **CA-04** (RN-01) — **Dado** o login **quando** preencho e-mail e senha válidos **então** o envio continua levando à área autenticada.
- **CA-05** (RN-02) — **Dado** o cadastro aberto **quando** leio o cabeçalho **então** o título continua “Comece pelo que já tem em casa.”

## Fora de escopo
- Mudar o texto do cadastro, do reset ou do “esqueci a senha”.
- Tela de boas-vindas separada.
- Nova animação ou biblioteca de UI.
- iOS.

## Perguntas em aberto
- —
