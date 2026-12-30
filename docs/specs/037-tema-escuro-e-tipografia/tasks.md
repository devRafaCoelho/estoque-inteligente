# 037 — Tasks: Tema escuro e tipografia

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-262, EI-263, EI-265 |
| CA-02 | EI-262, EI-265 |
| CA-03 | EI-264, EI-265 |
| CA-04 | EI-264, EI-265 |
| CA-05 | EI-262, EI-263, EI-265 |
| CA-06 | EI-264, EI-265 |
| CA-07 | EI-263, EI-265 |
| CA-08 | EI-262 |
| CA-09 | EI-264, EI-265 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-262 a EI-265 | *(execução)* |

---

## Web

- [x] **EI-262. Tokens de tema escuro, fontes e degradê**
  - **Atende:** CA-01, CA-02, CA-05, CA-08 (RF-01, RF-02, RF-03, RNF-01, RNF-02, RNF-03)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** O tema ainda é claro, com Nunito em todo o texto e fundo `#eef3ef`.
  - **Onde:** `apps/web/src/shared/ui/theme.ts`, `apps/web/src/app/main.tsx`, `apps/web/package.json`, `apps/web/index.html`, `apps/web/vite.config.ts` (alterar)
  - **Fix:** Tema `dark`, Comic Neue nos títulos, Nunito no corpo, degradê no fundo, fontes via `@fontsource/comic-neue` e contraste do texto principal.
  - **Precedente:** `theme.ts` e imports `@fontsource/nunito` em `main.tsx`
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Teste cobre modo, famílias, degradê e contraste ≥ 4,5:1; MUI permanece.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/ui/theme.spec.ts` (criar) + cenários:
    1. Dado o tema então o modo é escuro e o fundo padrão não é `#eef3ef`
    2. Dado um título então a família é Comic Neue; dado o corpo então é Nunito
    3. Dado texto creme sobre cartão e sobre o fundo então o contraste é ≥ 4,5:1
  - **Done:** Tema escuro, Comic Neue nos títulos, Nunito no corpo, degradê e `@fontsource/comic-neue`.
  - **Resultado:** pass — `theme.spec.ts` cobre modo, famílias, degradê e contraste. `package.json` mantém MUI. Gate: `pnpm verify` passou.
  - **Achados:** O Prettier quebrou uma linha longa em `theme.ts` na primeira rodada do gate.
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — o contraste e as famílias entram no teste do tema, não só na inspeção visual.

- [x] **EI-263. Superfícies escuras e lista em papel**
  - **Atende:** CA-01, CA-05, CA-07 (RF-01, RF-05, RN-02)
  - **Camada:** web
  - **Depende de:** EI-262
  - **Problema:** Pílula, topo, login e textos em `primary.dark` ainda assumem fundo claro.
  - **Onde:** `FloatingBottomNav.tsx`, `AppTopBar.tsx`, `AuthSplitLayout` (alterar); títulos `primary.dark`; `PaperShoppingList.styled.ts` permanece claro
  - **Fix:** Superfícies escuras no shell e no login; degradê visível; folha de papel continua clara com Caveat.
  - **Precedente:** tokens de `theme.ts`
  - **Conceito:** —
  - **Aceite:** Layouts autenticados e login usam o degradê; a folha de papel segue branca.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/ui/theme.spec.ts` (estender) + cenários:
    1. Dado o token de página então o degradê contém `#123626` e `#0E2A1C`
  - **Done:** Shell, login e cartões no tema escuro; folha de papel continua branca.
  - **Resultado:** pass — o degradê contém `#123626` e `#0E2A1C`. Gate: `pnpm verify` passou.
  - **Achados:** Títulos em `primary.dark` ficariam ilegíveis no cartão escuro; passaram a `primary.light`.
  - **Aprendizado:** —

- [x] **EI-264. Botões sociais só com ícone no toque**
  - **Atende:** CA-03, CA-04, CA-06, CA-09 (RF-04, RN-01, RNF-04)
  - **Camada:** web
  - **Depende de:** EI-262
  - **Problema:** Apple e Google mostram o rótulo também no celular e no tablet.
  - **Onde:** `GoogleSignInButton.tsx`, `AppleSignInButton.tsx`, `SocialAuthButtons.tsx` (alterar)
  - **Fix:** No toque, só o ícone, `aria-label` com o texto atual e área ≥ 44 px. No desktop fino, ícone e rótulo. Apple sem Client ID continua visível e não chama a API.
  - **Precedente:** `useShellMode` em `shared/lib`
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Função pura decide ícone × rótulo pelo mesmo critério do shell.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/account/account.spec.ts` (estender) + cenários:
    1. Dado shell de toque então o botão social fica só com ícone
    2. Dado shell desktop então o rótulo permanece
  - **Done:** `socialAuthIconOnly` e botões sociais que leem o mesmo critério do shell.
  - **Resultado:** pass — `account.spec.ts` cobre toque e desktop. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Adapter — `04-arquitetura.md` §7 — o botão social lê `useShellMode` em `shared/lib`, sem a feature falar com o Capacitor.

- [x] **EI-265. Validar o tema no browser**
  - **Atende:** CA-01 a CA-07 e CA-09 (RF-01 a RF-05, RN-01, RN-02)
  - **Camada:** web
  - **Depende de:** EI-263, EI-264
  - **Problema:** Os critérios visuais precisam ser conferidos no app aberto.
  - **Onde:** web local em http://localhost:5173
  - **Fix:** Conferir login e início em 390 px, tablet e 1280 px; lista em papel; Apple sem Client ID.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** CA-01 a CA-07 e CA-09 observados no Chrome.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado o login em 390 px então o fundo é o degradê escuro e os botões sociais mostram só o ícone
    2. Dado o login em 1280 px com ponteiro fino então o rótulo social permanece
    3. Dado o início autenticado então título em Comic Neue, texto em Nunito e cartão escuro legível
    4. Dado a lista em papel então a folha continua clara
    5. Dado o login sem Client ID da Apple então o botão aparece e não chama a API
  - **Done:** Login, cadastro, início, lista em papel, conta, financeiro e chat conferidos no Chrome.
  - **Resultado:** pass — em 390 px e 768 px os botões sociais ficaram 56×56 só com ícone e nome acessível. Em 1280 px com ponteiro fino o rótulo permaneceu. O fundo foi o degradê `#123626` → `#0E2A1C`. “Olá, Ana” usou Comic Neue e o texto de apoio Nunito. O cartão teve contraste 12,77:1. A folha de papel ficou branca com Caveat. O toque na Apple mostrou “O login com Apple ainda não está disponível.” e não chamou `/api/auth/apple`. Na conta em 390 px, vincular Google e Apple também ficou só com ícone. Gate: `pnpm verify` passou.
  - **Achados:** As capturas do browser emularam a viewport, mas o retrato às vezes recortou a faixa direita; `scrollWidth` conferiu que a página não transbordava.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Mesma branch do redesign** — a spec 037 depende do shell ainda não mergeado em `feat/ei-251-app-redesign`. Abrir outra branch a partir da `main` perderia esse trabalho.
2. **`primary.dark` continua fundo** — títulos que hoje usam `primary.dark` como cor de texto passam a `primary.light`, para o verde escuro da sidebar não virar texto ilegível no cartão.
3. **Degradê no `body`** — layouts deixam o fundo transparente ou repetem o mesmo degradê, para o sólido de `background.default` não cobrir o gradiente.

## Fora de escopo
- Copiar logo ou marca do Pet Sampas — ADR-0039.
- Seletor claro/escuro — spec 037.
- Commit e PR — só se o usuário pedir.

## Follow-ups
- —
