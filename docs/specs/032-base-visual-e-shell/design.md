# 032 — Design: Base visual e shell do app

## Estilo arquitetural
**Escolha:** composição em `app/layout`, com tokens em `shared/ui`. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o problema é de casca e hierarquia visual, não de regra de domínio.
**Por que não reescrever o web em Tailwind:** o MUI já cobre formulário, diálogo e tema; o visual de app depende do shell e dos tokens ([ADR-0037](../../adr/0037-shell-de-app-nav-flutuante-e-sidebar.md)).

## Modelo de domínio
Não há entidade nova. O shell lê sessão, contagem de alertas e estado de conexão já existentes.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova. Falhas de renderização do shell continuam no `ErrorBoundary` e no Sentry, quando o DSN existir.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | escolha pílula × sidebar a partir de largura e ponteiro; folha Mais; tokens |
| browser / device | CA-01 a CA-05, CA-07 e CA-08 no Chrome e, se houver, no emulador Android |

## Conceitos aplicados
- Adapter — `04-arquitetura.md` §7 — o shell consulta área segura e tipo de ponteiro sem as features falarem com o Capacitor.
- Qualidade automatizada — `04-arquitetura.md` §8 — critérios de viewport entram nos testes do web.

## Decisões
1. **Breakpoint de toque** — pílula quando a largura é menor que 1024 px **ou** o ponteiro é grosso (`pointer: coarse`). Sidebar só com largura ≥ 1024 px **e** ponteiro fino. Assim o tablet em paisagem continua com navegação de polegar.
2. **Pílula** — cinco posições no máximo; o centro pode ser ação destacada (definida na spec 033). Fundo translúcido, conteúdo rolando por baixo, degradê para o fundo da página.
3. **Sidebar** — marca, destinos principais e secundários, conta no rodapé. Sem item “Mais”.
4. **Topo no toque** — faixa leve com título da tela, sino e avatar. Sem logo repetido em cada página.
5. **Identidade** — verde `#1f7a4d` e Nunito permanecem; raio e sombra sobem para cartões de app. Caveat só onde já existe (lista em modo papel).
6. **Teclado** — com o teclado virtual aberto, a pílula some para não cobrir o campo.
7. **Apple** — o botão aparece em login e cadastro mesmo sem `VITE_APPLE_CLIENT_ID`. Sem configuração, o toque mostra que o login Apple ainda não está disponível e não chama a API.

## Riscos
- `env(safe-area-inset-*)` no WebView Android pode vir 0 — usar as variáveis já injetadas pelo Capacitor.
- Testes atuais do layout podem assumir `BottomNavigation` do MUI — atualizar seletores sem enfraquecer o aceite.
