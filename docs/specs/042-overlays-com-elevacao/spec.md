# 042 — Overlays com elevação

**Status:** concluída
**Contexto (módulo):** plataforma
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md)

## Problema
A lista de opções da UF e o menu do avatar usam quase a mesma cor do fundo da página (`#143426` sobre `#123626`). A sombra atual é fraca demais no tema escuro, então o menu parece colado no body. O mesmo vale para outros menus e listas que abrem por cima da tela, sem o fundo escurecido do diálogo.

## Objetivo
Abrir um menu ou uma lista de opções e ver a superfície destacada do fundo, com cor própria, borda e sombra.

## Requisitos funcionais
- **RF-01** — Menus flutuantes, inclusive o do avatar e o de compartilhar a lista, usam superfície distinta do fundo da página, com borda e sombra de elevação.
- **RF-02** — Listas de opções de autocomplete e de select, inclusive UF, categoria, unidade e produto, usam a mesma superfície elevada dos menus.
- **RF-03** — A dica flutuante (tooltip) também se distingue do fundo da página.

## Regras de negócio
- **RN-01** — Texto, ações e ordem dos itens desses menus e listas permanecem os mesmos.
- **RN-02** — Cartões, campos e o fundo em degradê da página permanecem como estão.

## Requisitos não funcionais
- **RNF-01** — Texto principal sobre a superfície elevada tem contraste de pelo menos 4,5:1.
- **RNF-02** — A superfície elevada não usa `#143426`, `#123626` nem `#0E2A1C`.

## Critérios de aceite
- **CA-01** (RF-01, RNF-02) — **Dado** o menu do avatar aberto **quando** inspeciono o fundo do menu **então** a cor é diferente do fundo da página, e o menu tem borda e sombra.
- **CA-02** (RF-02, RNF-02) — **Dado** o campo UF aberto no cadastro **quando** inspeciono a lista de opções **então** a cor é diferente do fundo da página, e a lista tem borda e sombra.
- **CA-03** (RF-02) — **Dado** o filtro de categoria da lista de produtos aberto **quando** inspeciono as opções **então** elas usam a mesma superfície elevada do menu do avatar.
- **CA-04** (RF-01) — **Dado** o menu de compartilhar da lista de compras aberto **quando** inspeciono o fundo **então** ele usa a mesma superfície elevada do menu do avatar.
- **CA-05** (RF-03) — **Dado** o ponteiro sobre o avatar **quando** a dica aparece **então** o fundo da dica é diferente do fundo da página.
- **CA-06** (RNF-01) — **Dado** a superfície elevada **quando** meço o contraste do texto principal **então** o valor é pelo menos 4,5:1.
- **CA-07** (RN-01) — **Dado** o menu do avatar **quando** escolho Minha conta **então** a navegação continua a mesma.
- **CA-08** (RN-02) — **Dado** o início autenticado **quando** inspeciono um cartão **então** o cartão continua com a superfície `#143426`.

## Fora de escopo
- Mudar o degradê da página, a cor dos cartões ou o modo papel da lista.
- Redesenhar diálogos e folhas com fundo escurecido — o véu já separa essas superfícies do body.
- Alterar cores de sucesso e erro das mensagens temporárias.
- iOS.

## Perguntas em aberto
- —
