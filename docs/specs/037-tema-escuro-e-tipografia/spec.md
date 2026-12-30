# 037 — Tema escuro e tipografia

**Status:** concluída
**Contexto (módulo):** plataforma
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0037](../../adr/0037-shell-de-app-nav-flutuante-e-sidebar.md), [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md)

## Problema
O redesign da Etapa 12 deixou o app com shell de aplicativo, mas o visual continua claro, com Nunito em todo o texto e fundo chapado. No celular e no tablet, os botões da Apple e do Google ainda mostram o rótulo por extenso. A referência do Pet Sampas usa tema escuro, Comic Neue nos títulos, Nunito no texto corrido, fundo em degradê verde e, no toque, login social só com ícone.

## Objetivo
Abrir o app e ver o mesmo clima visual da referência: escuro, títulos em Comic Neue, texto em Nunito, fundo em degradê verde, e no toque os botões da Apple e do Google só com o ícone.

## Requisitos funcionais
- **RF-01** — O tema do web, da PWA e do Android é escuro em todas as rotas, inclusive login, cadastro e lista compartilhada.
- **RF-02** — Títulos e textos principais usam Comic Neue. Texto corrido, campos, botões e textos secundários usam Nunito.
- **RF-03** — O fundo das páginas é o degradê verde vertical da referência (`#123626` → `#0E2A1C`), no lugar do fundo claro chapado.
- **RF-04** — No toque (celular e tablet), os botões da Apple e do Google (login, cadastro e vincular na conta) mostram só o ícone, com nome acessível. No desktop com ponteiro fino, o rótulo permanece.
- **RF-05** — Cartões, campos, diálogos, pílula, sidebar e folhas inferiores usam superfícies escuras com texto claro legível.

## Regras de negócio
- **RN-01** — O botão Apple continua visível sem Client ID e, nesse caso, não chama a API.
- **RN-02** — O modo papel da lista de compras continua com fundo claro de papel e letra manuscrita, porque esse visual é o da folha, não o do app.

## Requisitos não funcionais
- **RNF-01** — MUI continua sendo a base visual; não entra biblioteca de UI nova.
- **RNF-02** — As fontes vêm de pacote local (`@fontsource`), sem CDN paga nem serviço novo.
- **RNF-03** — Contraste de texto principal sobre o fundo e sobre o cartão atinge pelo menos 4,5:1.
- **RNF-04** — No toque, cada botão social só com ícone tem área de toque de pelo menos 44×44 px.

## Critérios de aceite
- **CA-01** (RF-01, RF-03) — **Dado** o app aberto no login ou numa rota autenticada **quando** inspeciono o fundo da página **então** o tema é escuro e o fundo é o degradê verde, sem o `#eef3ef` claro.
- **CA-02** (RF-02) — **Dado** uma tela com título e texto de apoio **quando** inspeciono a tipografia **então** o título usa Comic Neue e o texto de apoio usa Nunito.
- **CA-03** (RF-04, RNF-04) — **Dado** o login numa viewport de 390 px ou de tablet **quando** olho os botões da Apple e do Google **então** vejo só os ícones, cada um com pelo menos 44 px e nome acessível “Continuar com Apple” ou “Continuar com Google”.
- **CA-04** (RF-04) — **Dado** o login em 1280 px com ponteiro fino **quando** olho os botões da Apple e do Google **então** o rótulo continua visível ao lado do ícone.
- **CA-09** (RF-04) — **Dado** a página da conta numa viewport de toque **quando** o provedor ainda não está vinculado **então** o botão de vincular Apple ou Google mostra só o ícone, com o nome acessível do texto atual.
- **CA-05** (RF-05, RNF-03) — **Dado** o início autenticado no tema escuro **quando** leio um cartão **então** o texto principal sobre o cartão tem contraste de pelo menos 4,5:1.
- **CA-06** (RN-01) — **Dado** o login sem `VITE_APPLE_CLIENT_ID` **quando** toco no botão da Apple **então** ele continua visível e não chama a API.
- **CA-07** (RN-02) — **Dado** a lista no modo papel **quando** a abro **então** a folha continua clara, com a letra manuscrita atual.
- **CA-08** (RNF-01, RNF-02) — **Dado** o `package.json` do web **quando** o inspeciono **então** o MUI permanece e as fontes novas vêm de `@fontsource`.

## Fora de escopo
- Copiar logo, nome ou marca do Pet Sampas.
- Alternância claro/escuro pelo usuário.
- Trocar MUI por Tailwind.
- Redesenhar fluxos de compra, estoque ou lista — specs 033 a 036.
- iOS.

## Perguntas em aberto
- —
