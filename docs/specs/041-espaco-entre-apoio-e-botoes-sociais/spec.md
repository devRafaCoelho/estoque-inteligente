# 041 — Espaço entre o apoio e os botões sociais

**Status:** concluída
**Contexto (módulo):** conta
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md)

## Problema
No login e no cadastro, o texto de apoio fica perto demais dos botões da Apple e do Google. No toque a folga é 16 px; no desktop, 24 px. O cabeçalho e os botões sociais ficam visualmente grudados.

## Objetivo
Abrir o login ou o cadastro e ver um respiro claro entre o texto de apoio e os botões da Apple e do Google.

## Requisitos funcionais
- **RF-01** — No login, a distância vertical entre o fim do texto de apoio e o topo dos botões sociais é de pelo menos 40 px.
- **RF-02** — No primeiro passo do cadastro, a distância vertical entre o fim do texto de apoio e o topo dos botões sociais é de pelo menos 40 px.

## Regras de negócio
- **RN-01** — O fluxo de login e de cadastro (e-mail/senha, Google e Apple) permanece o mesmo.
- **RN-02** — Esqueci a senha e nova senha mantêm a folga atual entre o apoio e o formulário.

## Requisitos não funcionais
- **RNF-01** — A folga de pelo menos 40 px vale em 390 px e em 1280 px.
- **RNF-02** — Título, apoio, botões e campos continuam visíveis sem corte horizontal em 390 px.

## Critérios de aceite
- **CA-01** (RF-01, RNF-01) — **Dado** o login aberto em 390 px e em 1280 px **quando** meço a distância entre a base do apoio e o topo do primeiro botão social **então** o valor é pelo menos 40 px.
- **CA-02** (RF-02, RNF-01) — **Dado** o cadastro no primeiro passo, em 390 px e em 1280 px **quando** meço a distância entre a base do apoio e o topo do primeiro botão social **então** o valor é pelo menos 40 px.
- **CA-03** (RN-01) — **Dado** o login **quando** preencho e-mail e senha válidos **então** o envio continua levando à área autenticada.
- **CA-04** (RN-02) — **Dado** o esqueci a senha em 390 px **quando** meço a distância entre a base do apoio e o topo do campo de e-mail **então** o valor permanece abaixo de 40 px.
- **CA-05** (RNF-02) — **Dado** o login e o cadastro em 390 px **quando** observo a tela **então** título, apoio e botões sociais cabem na largura, sem rolagem horizontal.

## Fora de escopo
- Mudar textos, alinhamento ou animação do login e do cadastro.
- Mudar o tamanho, a ordem ou o visual dos botões da Apple e do Google.
- Ajustar o espaçamento de Minha conta, onde os botões sociais servem para vincular acesso.
- iOS.

## Perguntas em aberto
- —
