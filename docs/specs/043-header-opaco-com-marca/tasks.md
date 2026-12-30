# 043 — Tasks: Header opaco com a marca

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-280, EI-281 |
| CA-02 | EI-281 |
| CA-03 | EI-280, EI-281 |
| CA-04 | EI-280, EI-281 |
| CA-05 | EI-281 |
| CA-06 | EI-281 |
| CA-07 | EI-281 |
| CA-08 | EI-280 |
| CA-09 | EI-281 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-280-opaque-topbar-brand` | EI-280, EI-281 | [#113](https://github.com/devRafaCoelho/estoque-inteligente/pull/113) |

---

## Web

- [x] **EI-280. Header opaco com logo e nome**
  - **Atende:** CA-01, CA-03, CA-04, CA-08 (RF-01, RF-02, RF-03, RN-01, RNF-01, RNF-02)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** O topo de toque é translúcido e mostra o título da rota, então some no degradê e duplica o título da página.
  - **Onde:** `apps/web/src/shared/ui/theme.ts`, `theme.spec.ts`, `apps/web/src/app/layout/AppTopBar/AppTopBar.tsx` (alterar); `appTopBarCopy.ts` (criar)
  - **Fix:** Criar o token opaco do header, mais escuro que o degradê. No `AppTopBar`, usar esse fundo sem alfa nem blur. Trocar o título da rota pelo lockup completo de `brand-logo.png`, com o nome na fonte original e em duas linhas. O conjunto navega para `/dashboard` e tem altura mínima de 44 px. Manter sino e avatar.
  - **Precedente:** tokens de `theme.ts` e lockup do login, do cadastro e da `DesktopSidebar`
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Teste cobre a cor opaca, mais escura que o degradê, e o contraste do texto no header. O header deixa de chamar `resolvePageTitle`.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/ui/theme.spec.ts` (estender) + cenários:
    1. Dado o token do header então ele é opaco e mais escuro que `#123626` e `#0E2A1C`
    2. Dado o texto principal sobre o header então o contraste é pelo menos 4,5:1
    3. Dado o cartão então `background.paper` continua `#143426`
  - **Done:** Header de toque opaco `#081910` com o lockup completo do logo no lugar do título da rota.
  - **Resultado:** pass — `pnpm --filter web exec vitest run src/shared/ui/theme.spec.ts`: 5 testes passaram. Gate: `pnpm verify` passou.
  - **Achados:** A primeira versão colocou o ícone recortado e o nome em Comic Neue; o pedido seguinte pediu a fonte original do logo em duas linhas, então o header passou a usar o lockup completo. Duas rodadas antigas de `pnpm verify` falharam por timeout em testes de telemetria da API; as rodadas seguintes passaram.
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — a opacidade, o escurecimento do header e o contraste entram no teste do tema; o lockup com a fonte original foi conferido no browser.

- [x] **EI-281. Validar o header no browser**
  - **Atende:** CA-01 a CA-07, CA-09
  - **Camada:** web
  - **Depende de:** EI-280
  - **Problema:** Fundo opaco, marca, navegação ao início, título no conteúdo e sidebar do desktop precisam ser vistos no app.
  - **Onde:** web local em http://localhost:5173
  - **Fix:** Conferir o header em 390 px no início, estoque e lista; o toque na marca; o scroll; a área segura; e o desktop em 1280 px.
  - **Precedente:** roteiro de browser da spec 042
  - **Conceito:** —
  - **Aceite:** CA-01 a CA-07 e CA-09 observados no Chrome.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado 390 px então o header é opaco e mais escuro que o body
    2. Dado o scroll então o conteúdo não aparece através do header
    3. Dado início, estoque e lista então o header mostra logo e Estoque Inteligente, sem o título da rota
    4. Dado o estoque então o toque na marca leva a `/dashboard`, com alvo de pelo menos 44 px
    5. Dado o toque então sino e avatar continuam no header
    6. Dado o estoque então o título da página continua no body
    7. Dado 1280 px então a sidebar mostra o logo e o header de toque não aparece
    8. Dado o header então logo, nome, sino e avatar respeitam a folga superior
  - **Done:** Roteiro de browser conferido com o lockup completo no header de toque.
  - **Resultado:** pass — em 390 px o header ficou `rgb(8, 25, 16)`, sticky, sem blur. Início, estoque e lista mostraram `brand-logo.png` 160×44 com o nome em duas linhas; estoque com título “Estoque” no body e lista com “Lista”. Toque na marca em `/lista-compras` levou a `/dashboard`; o alvo tem 44 px. Sino e avatar permaneceram. Em 768 px o header de toque continuou. Em 1280 px com ponteiro fino a sidebar mostrou o logo e o header de toque não apareceu. Com `--safe-top` 24 px, logo, sino e avatar ficaram com topo ≥ 36 px. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Branch nova a partir da `main`** — o redesign já está mergeado; esta spec não reabre `feat/ei-251-app-redesign`.
2. **Token `#081910`** — verde opaco, mais escuro que `#0E2A1C`.
3. **Lockup completo do logo** — o header usa a mesma arte do login e do cadastro, com o nome na fonte original em duas linhas. Sem texto em Comic Neue.

## Fora de escopo
- Header no desktop, mudança do degradê, cartões e overlays — spec 043.

## Follow-ups
- —

## Checklist — fechar o planejamento
- [x] Spec com status `aprovada`
- [x] Todo CA coberto por pelo menos um card (tabela Cobertura)
- [x] Todo card com Atende, Camada, Onde, Fix, Aceite, Validação e Teste
- [x] Todo conceito do design em pelo menos uma task
- [x] Dependências em ordem (nenhuma task depende de outra posterior)
- [x] Toda task em exatamente um PR curto, e cada PR deixa a `main` funcionando
- [x] Decisões e Fora de escopo preenchidos
- [x] Nenhum `[x]` no planejamento
