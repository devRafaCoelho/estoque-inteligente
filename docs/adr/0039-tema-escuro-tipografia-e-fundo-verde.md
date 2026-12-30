# ADR-0039 — Tema escuro, Comic Neue nos títulos e fundo em degradê verde

**Status:** aceita
**Data:** 2026-12-30
**Origem:** spec [037](../specs/037-tema-escuro-e-tipografia/spec.md)

## Contexto
A Etapa 12 entregou o shell de app, mas manteve tema claro, Nunito em todo o texto e fundo `#eef3ef`. O [ADR-0037](./0037-shell-de-app-nav-flutuante-e-sidebar.md) tratou o Pet Sampas só como referência de padrão e recusou copiar cores, fontes e marca. Depois da revisão, o pedido passou a ser o clima visual da referência: tema escuro, títulos em Comic, texto secundário em Nunito, fundo em degradê verde e, no toque, botões da Apple e do Google só com ícone.

O MUI continua a base ([ADR-0006](./0006-web-react-vite-typescript-sem-next.md)). O uso segue pessoal e de custo zero: fonte local, sem serviço novo.

## Decisão
1. **Tema sempre escuro** no web, na PWA e no Android. Não há alternância claro/escuro.
2. **Tipografia:** Comic Neue nos títulos e textos principais; Nunito no texto corrido e nos controles. Caveat permanece só na lista em modo papel.
3. **Fundo:** degradê verde vertical `#123626` → `#0E2A1C`. Cartões usam superfície escura e texto creme.
4. **Login social no toque:** Apple e Google mostram só o ícone, com nome acessível. No desktop com ponteiro fino o rótulo permanece.
5. **Marca própria:** logo e nome continuam os do Estoque Inteligente. A referência entra em tema, fonte, fundo e densidade dos botões, não na marca.

Isto substitui o item 3 do ADR-0037 (“Identidade própria” / não copiar cores e tipografia). O restante do ADR-0037 (pílula, sidebar, MUI) continua valendo.

## Alternativas consideradas
- **Manter o tema claro da spec 032** — o app continua longe do visual pedido depois da revisão.
- **Comic Sans MS do sistema** — a referência usa Comic Neue; a fonte do sistema varia entre Windows, Android e o navegador.
- **Seletor claro/escuro** — o pedido é o tema escuro como padrão único; um seletor aumentaria estados sem necessidade agora.
- **Ícone também no desktop** — no ponteiro fino o rótulo ajuda a reconhecer o provedor; o pedido de só ícone vale para celular e tablet.

## Consequências
- Positivas: login, shell e telas passam a compartilhar o mesmo fundo e a mesma hierarquia tipográfica da referência.
- Negativas / custos aceitos: cores fixas claras espalhadas nas telas precisam ser revistas; o contraste do logo no fundo escuro precisa ser conferido.
- O que faria revisitar a decisão: o uso pedir tema claro, ou a Comic Neue prejudicar a leitura de textos longos.
