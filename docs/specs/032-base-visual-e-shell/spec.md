# 032 — Base visual e shell do app

**Status:** concluída
**Contexto (módulo):** plataforma (web e app)
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0007](../../adr/0007-app-nativo-com-capacitor.md), [ADR-0037](../../adr/0037-shell-de-app-nav-flutuante-e-sidebar.md)

## Problema
Depois do login, o app autenticado parece um sistema interno: barra superior fixa, navegação inferior colada na borda e páginas com o ritmo de um painel. O uso é no celular, e o mesmo código roda no Android.

## Objetivo
Abrir o app autenticado e reconhecer um aplicativo: conteúdo em primeiro plano, navegação de polegar no toque e sidebar no desktop, com a identidade visual do Estoque Inteligente.

## Requisitos funcionais
- **RF-01** — Em celular e tablet (toque), a navegação principal autenticada é uma pílula flutuante, afastada das bordas, respeitando a área segura inferior.
- **RF-02** — Em desktop com ponteiro fino, a navegação principal autenticada é uma sidebar fixa à esquerda; a pílula some.
- **RF-03** — O topo no toque mostra o contexto da tela, alertas e a conta, sem a barra de navegação desktop.
- **RF-04** — “Mais” abre uma folha inferior com os destinos secundários, em vez de um drawer de lista genérica.
- **RF-05** — Tokens de cor, raio, sombra, tipografia e espaçamento de `shared/ui` passam a descrever o visual de app; as telas autenticadas usam esses tokens.
- **RF-06** — Login, cadastro e recuperação de senha no celular ocupam a tela como um app (coluna única); no desktop o arranjo em duas colunas pode permanecer.
- **RF-07** — Login e cadastro mostram o botão **Continuar com Apple**, mesmo sem Client ID configurado. Sem configuração, o botão permanece visível e não inicia o fluxo da Apple.

## Regras de negócio
- **RN-01** — A navegação autenticada só aparece com sessão válida.
- **RN-02** — O aviso de uso sem conexão continua visível acima do conteúdo.

## Requisitos não funcionais
- **RNF-01** — Alvos de toque da navegação têm pelo menos 44×44 px.
- **RNF-02** — Com `prefers-reduced-motion`, a pílula troca de aba sem animação de deslocamento.
- **RNF-03** — O shell não introduz biblioteca de UI além do MUI já usado.
- **RNF-04** — No Android, a pílula e o conteúdo respeitam `--safe-area-inset-*` (ou `env(safe-area-inset-*)` quando a variável nativa não existir).

## Critérios de aceite
- **CA-01** (RF-01, RNF-01, RNF-04) — **Dado** uma viewport de 390×844 com toque **quando** abro qualquer rota autenticada **então** a navegação principal é uma pílula flutuante com margem inferior e lateral, e cada item tem área de toque de pelo menos 44 px.
- **CA-02** (RF-01) — **Dado** uma viewport de tablet (por exemplo 768×1024) **quando** abro uma rota autenticada **então** a pílula flutuante aparece e a sidebar não aparece.
- **CA-03** (RF-02) — **Dado** uma viewport de 1280×800 com ponteiro fino **quando** abro uma rota autenticada **então** a sidebar lista os destinos e a pílula não aparece.
- **CA-04** (RF-03) — **Dado** o toque **quando** estou numa rota autenticada **então** alertas e conta ficam no topo da tela, e os destinos principais ficam na pílula.
- **CA-05** (RF-04) — **Dado** o toque **quando** toco em Mais **então** abre uma folha inferior com os destinos secundários e um controle para fechar.
- **CA-06** (RF-05, RNF-03) — **Dado** o código do web **quando** inspeciono `apps/web/package.json` **então** MUI continua sendo a base visual e não há Tailwind nem outra biblioteca de UI nova.
- **CA-07** (RF-06) — **Dado** a tela de login numa viewport de 390 px **quando** a abro **então** o formulário ocupa a coluna única da tela, sem o painel lateral de marketing.
- **CA-08** (RN-02) — **Dado** o app autenticado sem conexão **quando** a faixa de offline aparece **então** ela não fica escondida atrás da pílula nem da sidebar.
- **CA-09** (RNF-02) — **Dado** `prefers-reduced-motion: reduce` **quando** troco de aba na pílula **então** o indicador ativo muda sem animação de deslocamento.
- **CA-10** (RF-07) — **Dado** a tela de login ou cadastro sem `VITE_APPLE_CLIENT_ID` **quando** a abro **então** o botão Continuar com Apple está visível e o toque não chama a API de login.

## Fora de escopo
- Mudar destinos e rótulos da navegação — spec [033](../033-inicio-e-mapa-de-navegacao/spec.md).
- Redesenhar o conteúdo de cada feature — specs 033 a 036.
- Modo escuro.
- Copiar cores, fontes ou marca do Pet Sampas.
- Trocar MUI por outra biblioteca.

## Perguntas em aberto
- —
