# 042 — Design: Overlays com elevação

## Estilo arquitetural
**Escolha:** tokens e overrides no tema MUI. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o problema é de superfície compartilhada; menus, selects e autocompletes já passam pelo tema.
**Por que não ajustar só o menu do avatar e a lista da UF:** o mesmo papel aparece no filtro de categoria, no compartilhar da lista, no autocomplete de produto e na dica do avatar.
**Por que não clarear todos os `Paper`:** login, cartões e folhas usam `Paper` ou `background.paper`; o pedido é só das camadas que flutuam sobre o body.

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
| unit | token da superfície elevada distinto do fundo e do cartão; contraste do texto |
| browser | CA-01 a CA-05, CA-07 e CA-08 no Chrome |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — cor, contraste e permanência do cartão entram em teste e no roteiro do browser.

## Decisões
1. **Causa** — `background.paper` `#143426` fica perto do topo do degradê `#123626`. O tema desliga o véu de elevação do `Paper`, e a sombra `rgba(15,61,40,0.18)` some no fundo escuro.
2. **Superfície elevada** — token novo, mais claro que o cartão, na mesma família verde. Menus, listas de opção e tooltip usam esse token.
3. **Borda e sombra** — borda clara translúcida e sombra escura, no mesmo espírito dos cartões, para o menu se soltar do body.
4. **Tema central** — overrides de `MuiMenu`, `MuiPopover`, `MuiAutocomplete` e `MuiTooltip`. A sombra antiga do menu do avatar e da navegação desktop deixa de ser a única defesa.
5. **Diálogo e folha** — ficam de fora porque o fundo escurecido já separa a superfície. Cartões continuam `#143426`.
6. **Autocomplete sem o slot compartilhado** — o seletor de produtos da baixa offline também recebe o override do tema.

## Riscos
- Superfície clara demais perder o clima escuro — manter o verde e só subir o bastante para distinguir do body.
- Override de `Paper` vazar para o login — limitar o estilo a menu, popover, autocomplete e tooltip.
