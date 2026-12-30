# 042 — Tasks: Overlays com elevação

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-278, EI-279 |
| CA-02 | EI-278, EI-279 |
| CA-03 | EI-278, EI-279 |
| CA-04 | EI-279 |
| CA-05 | EI-278, EI-279 |
| CA-06 | EI-278 |
| CA-07 | EI-279 |
| CA-08 | EI-278, EI-279 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-278, EI-279 | *(execução)* |

---

## Web

- [x] **EI-278. Superfície elevada em menus, listas e dicas**
  - **Atende:** CA-01, CA-02, CA-03, CA-05, CA-06, CA-08 (RF-01, RF-02, RF-03, RNF-01, RNF-02, RN-02)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** Menus e listas de opção usam a mesma cor do cartão e uma sombra fraca, então se misturam com o fundo da página.
  - **Onde:** `apps/web/src/shared/ui/theme.ts`, `theme.spec.ts`, `Header.styled.ts` (alterar)
  - **Fix:** Criar o token da superfície elevada, mais claro que o cartão. Aplicar cor, borda e sombra em menu, popover, autocomplete e tooltip. Tirar a sombra fraca que hoje cobre o tema no menu do avatar e na navegação.
  - **Precedente:** tokens e overrides de `theme.ts` da spec 037
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Teste cobre a cor distinta do fundo e do cartão, e o contraste do texto.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/ui/theme.spec.ts` (estender) + cenários:
    1. Dado o token da superfície elevada então ele não é `#143426`, `#123626` nem `#0E2A1C`
    2. Dado o texto principal sobre essa superfície então o contraste é pelo menos 4,5:1
    3. Dado o cartão então `background.paper` continua `#143426`
  - **Done:** Menus, listas de opção e dica usam `#245C42` com borda e sombra; o cartão permanece `#143426`.
  - **Resultado:** pass — `theme.spec.ts` cobre a cor distinta e o contraste. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — a superfície elevada e o contraste do texto entram no teste do tema.

- [x] **EI-279. Validar os overlays no browser**
  - **Atende:** CA-01 a CA-05, CA-07, CA-08
  - **Camada:** web
  - **Depende de:** EI-278
  - **Problema:** Menu, lista de UF, categoria, compartilhar, dica e cartão precisam ser vistos no app.
  - **Onde:** web local em http://localhost:5173
  - **Fix:** Conferir menu do avatar, UF no cadastro, categoria dos produtos, menu de compartilhar, tooltip e cartão do início.
  - **Precedente:** roteiro de browser da spec 037
  - **Conceito:** —
  - **Aceite:** CA-01 a CA-05, CA-07 e CA-08 observados no Chrome.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado o menu do avatar então o fundo difere da página e há borda e sombra
    2. Dado o campo UF no cadastro então a lista usa a mesma superfície elevada
    3. Dado o filtro de categoria então as opções usam essa superfície
    4. Dado o menu de compartilhar da lista então o fundo usa essa superfície
    5. Dado o ponteiro no avatar então a dica se distingue da página
    6. Dado Minha conta no menu então a navegação segue para `/minha-conta`
    7. Dado o início então o cartão continua `#143426`
  - **Done:** Menu do avatar, UF, categoria, compartilhar, dica e cartão conferidos no Chrome.
  - **Resultado:** pass — o menu do avatar, a lista da UF, o select de categoria e o menu de compartilhar usaram `rgb(36, 92, 66)` (`#245C42`), borda clara e sombra `0 14px 36px`. A dica do avatar mostrou “Perfil e opções” na mesma superfície. Minha conta no menu levou a `/minha-conta`. Os cartões do início permaneceram `rgb(20, 52, 38)` (`#143426`). Gate: `pnpm verify` passou.
  - **Achados:** O avatar só aparece no toque; no desktop a navegação é a sidebar. A barra superior não tinha a dica do avatar, então o `Tooltip` do cabeçalho antigo voltou para essa barra. Para abrir o menu de compartilhar, um item temporário foi adicionado e depois removido da lista.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Mesma branch do redesign** — a spec 042 depende do tema escuro ainda não mergeado em `feat/ei-251-app-redesign`.
2. **Token `#245C42`** — verde mais claro que o cartão, com contraste do texto creme acima de 4,5:1.

## Fora de escopo
- Diálogos, folhas com véu, cartões e mensagens temporárias — spec 042.
- Commit e PR — só se o usuário pedir.

## Follow-ups
- —
