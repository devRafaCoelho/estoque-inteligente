# ADR-0037 — Shell de app com navegação flutuante no toque e sidebar no desktop

**Status:** aceita
**Data:** 2026-12-30
**Origem:** spec [032](../specs/032-base-visual-e-shell/spec.md)

## Contexto
O app autenticado ainda parece um painel administrativo: `AppBar` fixa, `BottomNavigation` colada na borda e páginas com o mesmo ritmo de um sistema interno. O produto é pensado para o celular ([01-produto.md](../01-produto.md)). O projeto de referência `pet-sampas` usa pílula flutuante no toque e sidebar no desktop, com o conteúdo ocupando a tela.

O [ADR-0006](./0006-web-react-vite-typescript-sem-next.md) mantém MUI como base visual. Trocar a biblioteca só para copiar o visual do outro projeto atrasaria o redesign sem mudar o fluxo.

## Decisão
1. **Dois shells.** Em viewport de toque (celular e tablet, inclusive paisagem larga com ponteiro grosso) a navegação principal é uma pílula flutuante, solta das bordas, com área segura. Em desktop com ponteiro fino a navegação principal é uma sidebar fixa.
2. **MUI permanece.** Tokens, tipografia e componentes de `shared/ui` passam a servir o visual de app. Não entra Tailwind, shadcn nem outra biblioteca de UI nesta etapa.
3. **Identidade própria.** A referência é de padrão (pílula, sidebar, folhas inferiores, hierarquia de tela), não de marca. Cores, logo e tipografia continuam as do Estoque Inteligente.
4. **O mesmo código** serve web, PWA e Android. Safe area continua vindo de `platform/` e das variáveis já usadas no Capacitor.

## Alternativas consideradas
- **Manter o header + bottom nav atuais** — o app continua com cara de sistema.
- **Sidebar também no tablet** — no toque a sidebar come largura e compete com o polegar.
- **Trocar MUI por Tailwind/shadcn** — reescreveria telas que já funcionam; o ganho de “parecer app” vem do shell e da hierarquia, não da biblioteca.
- **Copiar a identidade visual do Pet Sampas** — misturaria duas marcas.

## Consequências
- Positivas: o mesmo bundle fica com cara de app no celular e de ferramenta no desktop; o MUI e os formulários atuais seguem válidos.
- Negativas / custos aceitos: o breakpoint deixa de ser só largura (`md`); testes de layout precisam cobrir toque e desktop.
- O que faria revisitar a decisão: o MUI impedir o visual combinado, ou o uso no desktop passar a pedir outra densidade.
