# 043 — Header opaco com a marca

**Status:** concluída
**Contexto (módulo):** plataforma
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0037](../../adr/0037-shell-de-app-nav-flutuante-e-sidebar.md), [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md)

## Problema
No toque, o topo autenticado é translúcido (`rgba(18, 54, 38, 0.92)` com blur) e mostra o título da rota. O conteúdo passa por baixo e o header some no degradê da página. O título da tela já aparece no conteúdo; o topo não precisa repetir “Início”, “Estoque” ou o nome de cada rota.

## Objetivo
Abrir qualquer tela autenticada no celular ou tablet e ver um header sólido, mais escuro que o body, com o logo e o nome Estoque Inteligente no lugar do título da página.

## Requisitos funcionais
- **RF-01** — No shell de toque, o header autenticado usa fundo opaco, num verde mais escuro que o degradê do body. O fundo da página não aparece através do header.
- **RF-02** — No lugar do título da rota, o header mostra o lockup da marca: ícone e o nome **Estoque Inteligente** na fonte original do logo, com o nome em duas linhas como no login e no cadastro.
- **RF-03** — Tocar no logo ou no nome leva ao início autenticado.
- **RF-04** — Alertas e conta permanecem à direita do header.

## Regras de negócio
- **RN-01** — O título de cada tela continua no conteúdo da página. O header não volta a mostrar esse título.
- **RN-02** — A navegação principal continua na pílula no toque e na sidebar no desktop.

## Requisitos não funcionais
- **RNF-01** — O letreiro **Estoque Inteligente** do logo no header permanece legível sobre o fundo opaco do header.
- **RNF-02** — O alvo de toque do logo com o nome tem pelo menos 44×44 px.
- **RNF-03** — O header continua respeitando `--safe-top` (ou `env(safe-area-inset-top)`).
- **RNF-04** — O header não introduz biblioteca de UI além do MUI já usado.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** uma viewport de 390×844 com toque **quando** abro uma rota autenticada e inspeciono o header **então** o fundo é opaco (alfa 1) e a cor é mais escura que `#123626` e que `#0E2A1C`.
- **CA-02** (RF-01) — **Dado** o header opaco **quando** rolo a página **então** o conteúdo não fica visível através do header.
- **CA-03** (RF-02, RN-01) — **Dado** o início, a lista de produtos e a lista de compras no toque **quando** olho o header **então** vejo o lockup completo do logo, com o nome **Estoque Inteligente** na fonte original e em duas linhas, e não vejo “Início”, “Estoque” nem “Lista” como título do header em Comic Neue.
- **CA-04** (RF-03, RNF-02) — **Dado** uma rota autenticada que não é o início **quando** toco no logo ou no nome do header **então** vou para `/dashboard`, e o alvo tem pelo menos 44 px de altura.
- **CA-05** (RF-04) — **Dado** o toque **quando** estou numa rota autenticada **então** o sino de alertas e o avatar continuam no header.
- **CA-06** (RN-01) — **Dado** a lista de produtos no toque **quando** olho o conteúdo **então** o título da página continua visível no body.
- **CA-07** (RN-02) — **Dado** uma viewport de 1280×800 com ponteiro fino **quando** abro uma rota autenticada **então** a sidebar continua com o logo e o header de toque não aparece.
- **CA-08** (RNF-01) — **Dado** o header autenticado no toque **quando** olho o lockup **então** o letreiro verde do logo se distingue do fundo `#081910`.
- **CA-09** (RNF-03) — **Dado** o app com área segura superior **quando** o header é desenhado **então** o logo, o nome, o sino e o avatar ficam abaixo dessa área.

## Fora de escopo
- Colocar um header no desktop — a sidebar já mostra o logo.
- Mudar o degradê do body, a cor dos cartões ou a superfície dos overlays.
- Trocar o arquivo do logo ou redesenhar a marca.
- Recolocar o título da rota em outro canto do header.
- iOS.

## Perguntas em aberto
- —
