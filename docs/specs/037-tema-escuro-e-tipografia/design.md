# 037 — Design: Tema escuro e tipografia

## Estilo arquitetural
**Escolha:** tokens em `shared/ui/theme.ts` e ajuste pontual dos botões sociais. A escolha hexagonal/camadas da API não se aplica.
**Por quê:** o pedido é de tema, tipografia e apresentação; não há regra de domínio nem contrato novo.
**Por que não reabrir a spec 032:** ela já está concluída e deixou modo escuro e cópia visual da referência fora de escopo. Esta spec registra a decisão nova.
**Por que não trocar o MUI:** o [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md) mantém o MUI; o tema escuro cabe no `createTheme`.

## Modelo de domínio
Não há entidade nova. Estoque, preview e login social seguem as regras atuais.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova. Falha de renderização do tema continua no `ErrorBoundary` e no Sentry, quando o DSN existir.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | tokens de tema (modo escuro, famílias tipográficas, degradê); botão social só com ícone no toque |
| browser | CA-01 a CA-07 e CA-09 no Chrome, em 390 px, tablet e 1280 px |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — modo do tema, fontes e botões do toque entram em teste.
- Adapter — `04-arquitetura.md` §7 — o botão social decide ícone ou rótulo pelo mesmo `useShellMode` do shell, sem a feature falar com o Capacitor.

## Decisões
1. **Spec nova, não reabrir a 032** — a 032 concluiu o shell claro. A correção visual vira a 037 e o [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md) substitui só o ponto de identidade própria do ADR-0037.
2. **Sempre escuro** — não há seletor claro/escuro. O tema padrão do MUI passa a `mode: 'dark'`.
3. **Comic Neue, não Comic Sans MS** — a referência usa Comic Neue com fallback Comic Sans MS. O app carrega Comic Neue via `@fontsource/comic-neue`. Títulos (`h1`–`h6`) e textos principais usam essa família; o restante herda Nunito.
4. **Degradê do fundo** — `linear-gradient(180deg, #123626 0%, #0E2A1C 100%)` no `body` e no layout. Cartão usa superfície escura (`#143426`), texto creme (`#fbf8f0`).
5. **Ícone no toque** — o critério é o mesmo do shell: largura menor que 1024 px ou ponteiro grosso. Vale para login, cadastro e vincular na conta. O botão fica só com o ícone e `aria-label` com o texto atual. No desktop fino, ícone e rótulo.
6. **Lista em papel** — continua clara e com Caveat, porque RN-02 preserva a folha.
7. **Logo** — permanece o do Estoque Inteligente. Se o arquivo atual sumir no fundo escuro, a execução ajusta o tratamento visual sem trocar a marca.
8. **Cores hardcoded claras** — a execução troca fundos `#eef3ef` e `#ffffff` de página pelo token do tema, exceto a folha de papel.

## Riscos
- Texto cinza do tema claro pode perder contraste no escuro — revisar `text.secondary` e estados de estoque.
- O botão oficial do Google renderiza o próprio iframe; no toque o controle visível precisa ser o botão só com ícone, sem esconder o fluxo atual de credencial.
- Contraste do logo sobre o degradê — conferir no login e na sidebar.
