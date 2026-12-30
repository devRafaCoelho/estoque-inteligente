# 038 — Tasks: Login convidativo

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-266, EI-268 |
| CA-02 | EI-266, EI-268 |
| CA-03 | EI-267, EI-268 |
| CA-04 | EI-267, EI-268 |
| CA-05 | EI-268 |
| CA-06 | EI-267 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-266 a EI-268 | *(execução)* |

---

## Web

- [x] **EI-266. Título convidativo e logo centralizado**
  - **Atende:** CA-01, CA-02 (RF-01, RF-02)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** O login abre com “Acesse sua conta” e o logo alinhado à esquerda no toque.
  - **Onde:** `loginPageCopy.ts`, `LoginPage.tsx`, `AuthSplitLayout.tsx`, `AuthSplitLayout.styled.ts` (alterar)
  - **Fix:** Trocar o título e acrescentar o texto de apoio. Centralizar o logo no toque e na coluna da marca no desktop.
  - **Precedente:** `AuthSplitLayout` e textos em `*Copy.ts`
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Teste cobre os textos novos; o logo do toque usa alinhamento central.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/account/account.spec.ts` (estender) + cenários:
    1. Dado o copy do login então o título é o texto convidativo e o apoio está preenchido
    2. Dado o copy então “Acesse sua conta” não aparece
  - **Done:** Título e apoio novos; logo centralizado no layout de autenticação.
  - **Resultado:** pass — `account.spec.ts` cobre o copy. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — o texto do login entra no teste de copy, e o centro do logo fica no roteiro do browser.

- [x] **EI-267. Entrada suave do login**
  - **Atende:** CA-03, CA-04, CA-06 (RF-03, RNF-01, RNF-02, RNF-03)
  - **Camada:** web
  - **Depende de:** EI-266
  - **Problema:** O conteúdo do login aparece de uma vez, sem a entrada da referência.
  - **Onde:** `AuthSplitLayout.tsx`, `AuthSplitLayout.styled.ts`, `authEnterMotion.ts` (alterar | novo)
  - **Fix:** Fade e subida em sequência, duração total ≤ 1 s. Com redução de movimento, sem animação. Sem dependência nova.
  - **Precedente:** `usePrefersReducedMotion` em `shared/lib`
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Helper devolve animação só quando o movimento não está reduzido; `package.json` sem lib de animação.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/account/account.spec.ts` (estender) + cenários:
    1. Dado movimento permitido então a duração total da entrada é ≤ 1000 ms
    2. Dado redução de movimento então a animação fica desligada
  - **Done:** Entrada com `@keyframes authEnter`; helper em `authEnterMotion.ts`.
  - **Resultado:** pass — duração total 880 ms; com redução de movimento a animação desliga. `package.json` sem lib nova. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Adapter — `04-arquitetura.md` §7 — o layout lê `usePrefersReducedMotion`, o mesmo gancho do shell, sem falar com o Capacitor.

- [x] **EI-268. Validar o login no browser**
  - **Atende:** CA-01 a CA-05 (RF-01 a RF-03, RN-01, RNF-01, RNF-03)
  - **Camada:** web
  - **Depende de:** EI-267
  - **Problema:** Textos, centro do logo, animação e o fluxo de login precisam ser vistos no app.
  - **Onde:** web local em http://localhost:5173/login
  - **Fix:** Conferir login em 390 px e 1280 px, redução de movimento e envio de e-mail/senha.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** CA-01 a CA-05 observados no Chrome.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado o login então o título convidativo e o apoio aparecem, sem “Acesse sua conta”
    2. Dado 390 px então o centro do logo coincide com o centro da tela, folga ≤ 8 px
    3. Dado a abertura então a animação termina em até 1 s; com reduced motion o conteúdo já está visível
    4. Dado e-mail e senha válidos então o login segue para a área autenticada
  - **Done:** Login em 390 px e 1280 px, redução de movimento, cadastro e envio conferidos.
  - **Resultado:** pass — o título foi “Tudo o que tem em casa, num só lugar.” e o apoio apareceu. Em 390 px o centro do logo ficou a 0,19 px do centro da tela. A animação `authEnter` durou 0,6 s com atraso de 0,28 s no formulário. Com `prefers-reduced-motion` o conteúdo já estava visível, sem animação. O envio levou a `/dashboard`. No cadastro em 390 px o logo também ficou centralizado e o título “Crie sua conta” permaneceu. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Mesma branch do redesign** — a spec 038 depende do layout de autenticação ainda não mergeado em `feat/ei-251-app-redesign`.
2. **Animação no layout compartilhado** — login, cadastro e senha usam a mesma entrada; só o login troca o título.

## Fora de escopo
- Tela de boas-vindas separada — spec 038.
- Framer Motion ou outra lib de animação — RNF-02.
- Commit e PR — só se o usuário pedir.

## Follow-ups
- —
