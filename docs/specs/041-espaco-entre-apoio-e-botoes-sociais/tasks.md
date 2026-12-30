# 041 — Tasks: Espaço entre o apoio e os botões sociais

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-276, EI-277 |
| CA-02 | EI-276, EI-277 |
| CA-03 | EI-277 |
| CA-04 | EI-276, EI-277 |
| CA-05 | EI-277 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-276, EI-277 | *(execução)* |

---

## Web

- [x] **EI-276. Folga maior entre o apoio e os botões sociais**
  - **Atende:** CA-01, CA-02, CA-04 (RF-01, RF-02, RN-02)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** No login e no cadastro, o apoio fica a 16 px dos botões sociais no toque e a 24 px no desktop.
  - **Onde:** `AuthSplitLayout.styled.ts`, `AuthSplitLayout.tsx`, `LoginPage.tsx`, `RegisterPage.tsx` (alterar)
  - **Fix:** Acrescentar um espaçamento opcional do cabeçalho em `AuthSplitLayout`. Login e cadastro pedem 40 px. O padrão das outras telas de autenticação permanece 16 px no toque e 24 px no desktop.
  - **Precedente:** `headerAlign` opcional da spec 040 em `AuthSplitLayout`
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Teste cobre a folga nova no toque e no desktop, e o padrão das outras telas.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/account/account.spec.ts` (estender) + cenários:
    1. Dado o espaçamento amplo então o toque e o desktop usam 40 px
    2. Dado o espaçamento padrão então o toque permanece 16 px e o desktop 24 px
  - **Done:** Login e cadastro pedem 40 px abaixo do apoio; as outras telas de autenticação mantêm o padrão.
  - **Resultado:** pass — `account.spec.ts` cobre 40 px no espaçamento amplo e 16/24 px no padrão. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — a folga de 40 px e o padrão das outras telas entram no teste do helper de espaçamento.

- [x] **EI-277. Validar a folga no browser**
  - **Atende:** CA-01 a CA-05
  - **Camada:** web
  - **Depende de:** EI-276
  - **Problema:** A folga, o login e o esqueci a senha precisam ser vistos no app.
  - **Onde:** web local em http://localhost:5173/login, /register e /forgot-password
  - **Fix:** Conferir a distância no login e no cadastro em 390 px e 1280 px, o envio de e-mail/senha, a folga do esqueci a senha e a ausência de rolagem horizontal.
  - **Precedente:** roteiro de browser da spec 040
  - **Conceito:** —
  - **Aceite:** CA-01 a CA-05 observados no Chrome.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado o login em 390 px e 1280 px então a folga entre o apoio e o primeiro botão social é pelo menos 40 px
    2. Dado o cadastro no primeiro passo em 390 px e 1280 px então essa folga é pelo menos 40 px
    3. Dado e-mail e senha válidos então o login segue para a área autenticada
    4. Dado o esqueci a senha em 390 px então a folga entre o apoio e o campo de e-mail permanece abaixo de 40 px
    5. Dado o login e o cadastro em 390 px então não há rolagem horizontal
  - **Done:** Login, cadastro e esqueci a senha conferidos no Chrome.
  - **Resultado:** pass — no login e no cadastro, em 390 px e 1280 px, a folga entre o apoio e o primeiro botão social foi 40 px. Em 390 px não houve rolagem horizontal. O esqueci a senha manteve 16 px entre o apoio e o campo de e-mail. O envio de e-mail e senha levou a `/dashboard`. Gate: `pnpm verify` passou.
  - **Achados:** As rotas reais são `/cadastro` e `/esqueci-senha`.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Mesma branch do redesign** — a spec 041 depende do layout de autenticação ainda não mergeado em `feat/ei-251-app-redesign`.
2. **Espaçamento opcional no layout** — só login e cadastro pedem 40 px; esqueci a senha e nova senha ficam no padrão atual.

## Fora de escopo
- Textos, alinhamento, animação e visual dos botões sociais — spec 041.
- Commit e PR — só se o usuário pedir.

## Follow-ups
- —
