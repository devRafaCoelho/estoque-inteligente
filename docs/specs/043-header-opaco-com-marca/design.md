# 043 — Design: Header opaco com a marca

## Estilo arquitetural
**Escolha:** ajuste pontual do `AppTopBar` e um token de cor no tema. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o problema é só de apresentação do shell de toque; não há regra de domínio, contrato nem banco.
**Por que não um header novo no desktop:** o pedido fala do header atual; no desktop a navegação é a sidebar, que já mostra o logo.
**Por que não um componente de marca compartilhado com login e sidebar:** o login centraliza o lockup grande; a sidebar usa a imagem na coluna escura. O header de toque reusa a mesma arte, em tamanho de faixa, com alvo de toque e destino ao início.

## Modelo de domínio
Não há entidade nova.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova. Falha de renderização continua no `ErrorBoundary`.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | token do header opaco e mais escuro que o degradê; contraste do nome |
| browser | CA-01 a CA-07 e CA-09 no Chrome, em 390 px, tablet e 1280 px |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — opacidade, cor, marca e permanência do título da página entram em teste e no roteiro do browser.

## Decisões
1. **Só o header de toque** — `AppTopBar` é o header que hoje é translúcido e mostra `resolvePageTitle`. O desktop permanece com a sidebar.
2. **Fundo opaco e mais escuro** — token novo, por exemplo `#081910`, distinto de `#123626`, `#0E2A1C` e `#143426`. Sem alfa e sem `backdrop-filter`.
3. **Logo e nome** — o header usa o lockup completo de `brand-logo.png`, o mesmo do login e do cadastro: ícone à esquerda e o nome na fonte original, em duas linhas. Não entra texto em Comic Neue ao lado do ícone.
4. **Toque na marca** — o conjunto logo + nome navega para `/dashboard`, no mesmo destino do logo da sidebar.
5. **Título da página** — sai do header. Cada tela autenticada já tem o próprio título no conteúdo. `resolvePageTitle` deixa de alimentar o `AppTopBar`.
6. **Alertas e conta** — continuam à direita. Sino, avatar e menus não mudam de comportamento.
7. **Sem ADR novo** — a mudança não altera o shell (pílula/sidebar), o MUI nem a identidade do tema escuro. Só corrige o topo de toque da Etapa 12.

## Riscos
- O lockup completo + sino + avatar não caberem em 390 px — reduzir a altura da imagem, sem recortar o letreiro.
- Verde do header coincidir com o topo do degradê — o token fica mais escuro que `#0E2A1C`, o fim do degradê.
