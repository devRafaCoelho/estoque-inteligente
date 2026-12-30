# 040 — Tasks: Login em duas frases

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-274, EI-275 |
| CA-02 | EI-274, EI-275 |
| CA-03 | EI-274, EI-275 |
| CA-04 | EI-275 |
| CA-05 | EI-275 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-274, EI-275 | *(execução)* |

---

## Web

- [x] **EI-274. Título em duas frases e apoio centralizado**
  - **Atende:** CA-01, CA-02, CA-03 (RF-01, RF-02, RF-03)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** O login mostra uma frase só e, no desktop, o cabeçalho fica à esquerda.
  - **Onde:** `loginPageCopy.ts`, `LoginPage.tsx`, `AuthSplitLayout.tsx`, `AuthSplitLayout.styled.ts` (alterar)
  - **Fix:** Trocar o título para as duas frases em linhas separadas. Quebrar o apoio em duas linhas. Centralizar o cabeçalho do login no toque e no desktop, sem mudar o alinhamento das outras telas de autenticação.
  - **Precedente:** `LOGIN_PAGE_COPY` e `AuthSplitLayout` da spec 038
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Teste cobre as duas frases, a frase antiga some e o apoio tem quebra de linha.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/account/account.spec.ts` (estender) + cenários:
    1. Dado o copy do login então o título tem “Tudo o que tem na sua casa.” e “Num só lugar.”
    2. Dado o copy então a frase “Tudo o que tem em casa, num só lugar.” não aparece
    3. Dado o apoio então ele contém quebra de linha
  - **Done:** Título e apoio em duas linhas; cabeçalho do login centralizado.
  - **Resultado:** pass — `account.spec.ts` cobre as frases novas e a quebra do apoio. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — as duas frases e a quebra do apoio entram no teste de copy; o centro fica no roteiro do browser.

- [x] **EI-275. Validar o login em duas frases no browser**
  - **Atende:** CA-01 a CA-05
  - **Camada:** web
  - **Depende de:** EI-274
  - **Problema:** Texto, centro, quebra de linha, envio e cadastro precisam ser vistos no app.
  - **Onde:** web local em http://localhost:5173/login
  - **Fix:** Conferir login em 390 px e 1280 px, envio de e-mail/senha e título do cadastro.
  - **Precedente:** roteiro de browser da spec 038
  - **Conceito:** —
  - **Aceite:** CA-01 a CA-05 observados no Chrome.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado o login então as duas frases do título aparecem em linhas distintas
    2. Dado 390 px e 1280 px então o título está centralizado na coluna do formulário, folga ≤ 8 px
    3. Dado o apoio então ele está centralizado e ocupa pelo menos duas linhas
    4. Dado e-mail e senha válidos então o login segue para a área autenticada
    5. Dado o cadastro então o título continua “Comece pelo que já tem em casa.”
  - **Done:** Login em 390 px e 1280 px, envio e cadastro conferidos.
  - **Resultado:** pass — o título mostrou “Tudo o que tem na sua casa.” e “Num só lugar.” em linhas distintas. O apoio mostrou “Entre para ver o que está acabando” e “e montar a lista de compras.” Em 390 px e 1280 px o centro do título e do apoio ficou a 0 px da coluna do formulário. O envio levou a `/dashboard`. No cadastro o título continuou “Comece pelo que já tem em casa.” e, no desktop, o cabeçalho permaneceu à esquerda. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Mesma branch do redesign** — a spec 040 depende do layout de autenticação ainda não mergeado em `feat/ei-251-app-redesign`.
2. **Alinhamento opcional no layout** — só o login pede cabeçalho centralizado; as outras telas de autenticação ficam como estão.

## Fora de escopo
- Texto do cadastro, do reset e do “esqueci a senha” — spec 040.
- Commit e PR — só se o usuário pedir.

## Follow-ups
- —
