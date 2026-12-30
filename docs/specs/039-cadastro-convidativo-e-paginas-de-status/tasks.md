# 039 — Tasks: Cadastro convidativo e páginas de status

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-269, EI-273 |
| CA-02 | EI-269, EI-273 |
| CA-03 | EI-273 |
| CA-04 | EI-271, EI-273 |
| CA-05 | EI-271, EI-273 |
| CA-06 | EI-272, EI-273 |
| CA-07 | EI-269, EI-270, EI-273 |
| CA-08 | EI-270, EI-273 |
| CA-09 | EI-270 |
| CA-10 | EI-273 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-269 a EI-273 | *(execução)* |

---

## Web

- [x] **EI-269. Título convidativo no cadastro**
  - **Atende:** CA-01, CA-02 (RF-01, RF-02, RN-01, RN-02)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** O cadastro abre com “Crie sua conta” e ainda não tem o texto de apoio do login.
  - **Onde:** `apps/web/src/features/account/pages/RegisterPage/registerPageCopy.ts`, `RegisterPage.tsx` (alterar)
  - **Fix:** Trocar o título para “Comece pelo que já tem em casa.”, acrescentar o apoio “Crie sua conta para ver o que está acabando e montar a lista de compras.” e passar `formSubtitle` ao `AuthSplitLayout`. Manter `SocialAuthButtons` no primeiro passo.
  - **Precedente:** `loginPageCopy.ts` e `LoginPage.tsx` da spec 038
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Teste cobre o copy novo; o cadastro continua importando os botões sociais.
  - **Validação:** unit
  - **Teste:** `apps/web/src/features/account/account.spec.ts` (estender) + cenários:
    1. Dado o copy do cadastro então o título é o texto convidativo e o apoio está preenchido
    2. Dado o copy então “Crie sua conta” não é o título principal
    3. Dado o Apple sem Client ID então `isAppleAuthConfigured` continua falso
  - **Done:** Título e apoio novos no cadastro; botões sociais mantidos no primeiro passo.
  - **Resultado:** pass — `account.spec.ts` cobre o copy e `isAppleAuthConfigured`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — o texto do cadastro entra no teste de copy, e a Apple inerte fica no mesmo teste de configuração.

- [x] **EI-270. Página de status no visual do app**
  - **Atende:** CA-07, CA-08, CA-09 (RNF-01, RNF-02, RNF-03)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** Ainda não existe um layout compartilhado para 404 e falha de tela. O helper de entrada está em `features/account`, e `shared/` não pode importar feature.
  - **Onde:** `apps/web/src/shared/ui/StatusPage/` (novo); `apps/web/src/shared/lib/authEnterMotion.ts` (mover de `features/account/lib`); `AuthSplitLayout.tsx` e `account.spec.ts` (alterar imports)
  - **Fix:** Criar `StatusPage` com logo, título, apoio e ações, tema escuro, Comic Neue, Nunito, `safe-area` e a mesma entrada CSS do login. Mover o helper de movimento para `shared/lib`. Sem dependência nova.
  - **Precedente:** `AuthSplitLayout` e `usePrefersReducedMotion`
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Copy das páginas de status está nos textos combinados; o helper desliga a animação com redução de movimento; `package.json` sem lib nova.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/ui/StatusPage/statusPage.spec.ts` (criar) + `account.spec.ts` (ajustar import) + cenários:
    1. Dado o copy do 404 então o título é “Essa página não está no estoque.”
    2. Dado o copy do erro então o título é “Algo deu errado” e existe a ação Recarregar
    3. Dado redução de movimento então a entrada fica desligada
    4. Dado o `package.json` do web então não há dependência de animação nova
  - **Done:** `StatusPage` em `shared/ui`; helper e `authEnterSx` em `shared`.
  - **Resultado:** pass — `statusPage.spec.ts` cobre copy, redução de movimento e `package.json`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Adapter — `04-arquitetura.md` §7 — `StatusPage` lê `usePrefersReducedMotion`, o mesmo gancho do shell, sem importar feature.

- [x] **EI-271. Página 404 na rota desconhecida**
  - **Atende:** CA-04, CA-05 (RF-03, RN-03)
  - **Camada:** web
  - **Depende de:** EI-270
  - **Problema:** A rota `*` redireciona para `/dashboard` e esconde o endereço inexistente.
  - **Onde:** `apps/web/src/app/AppRouter.tsx` (alterar); `apps/web/src/app/pages/NotFoundPage/` (novo)
  - **Fix:** Trocar o curinga pela página 404. Com sessão, o botão vai ao início; sem sessão, vai ao login. Manter `/` redirecionando ao dashboard. Não capturar `/lista-compartilhada/:token`.
  - **Precedente:** `PrivateRoute` e `StatusPage`
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Helper devolve `/dashboard` com sessão e `/login` sem sessão; a rota `*` deixa de apontar para o redirecionamento antigo.
  - **Validação:** unit
  - **Teste:** `apps/web/src/app/pages/NotFoundPage/notFoundPage.spec.ts` (criar) + cenários:
    1. Dado sessão autenticada então o destino do botão é `/dashboard`
    2. Dado nenhuma sessão então o destino do botão é `/login`
  - **Done:** Rota `*` renderiza `NotFoundPage`; o destino do botão depende da sessão.
  - **Resultado:** pass — `notFoundPage.spec.ts` cobre os dois destinos. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — o destino do 404 entra em teste unitário, e a tela em si fica no roteiro do browser.

- [x] **EI-272. Página “Algo deu errado” no limite de erro**
  - **Atende:** CA-06 (RF-04, RNF-04)
  - **Camada:** web
  - **Depende de:** EI-270
  - **Problema:** O fallback do `ErrorBoundary` é um bloco solto, fora do visual do app.
  - **Onde:** `apps/web/src/shared/monitoring/ErrorBoundary.tsx` (alterar)
  - **Fix:** Renderizar `StatusPage` com “Algo deu errado”, Recarregar e atalho ao início por navegação de página inteira. Continuar chamando `reportError`.
  - **Precedente:** `ErrorBoundary` atual e `monitoring.spec.ts`
  - **Conceito:** Observabilidade no front — `08-observabilidade.md` §12
  - **Aceite:** O fallback usa os textos da página de erro; `componentDidCatch` continua reportando.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/monitoring/errorBoundary.spec.ts` (criar) + cenários:
    1. Dado o copy do fallback então o título é “Algo deu errado” e a ação principal é Recarregar
    2. Dado uma falha capturada então `reportError` é chamado
  - **Done:** Fallback no visual do app; `reportBoundaryError` continua encaminhando ao monitoramento.
  - **Resultado:** pass — `errorBoundary.spec.ts` cobre copy e reporte. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Observabilidade no front — `08-observabilidade.md` §12 — a falha de tela continua em `reportError`; só a apresentação do fallback mudou.

- [x] **EI-273. Validar cadastro e páginas de status no browser**
  - **Atende:** CA-01 a CA-08, CA-10
  - **Camada:** web
  - **Depende de:** EI-269, EI-271, EI-272
  - **Problema:** Textos, botões sociais, 404, erro, tipografia e redução de movimento precisam ser vistos no app.
  - **Onde:** web local em http://localhost:5173
  - **Fix:** Conferir cadastro, rota inexistente com e sem sessão, fallback de erro, lista compartilhada inválida e redução de movimento, em 390 px e 1280 px.
  - **Precedente:** roteiro de browser da spec 038
  - **Conceito:** —
  - **Aceite:** CA-01 a CA-08 e CA-10 observados no Chrome.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado o cadastro então o título convidativo e o apoio aparecem, sem “Crie sua conta” como título principal, e Apple/Google seguem no primeiro passo
    2. Dado os três passos com dados válidos então o cadastro leva à área autenticada
    3. Dado sessão e um endereço inexistente então aparece o 404 e o botão leva ao início
    4. Dado nenhuma sessão e um endereço inexistente então aparece o 404 e o botão leva ao login
    5. Dado uma falha de renderização então aparece “Algo deu errado” com Recarregar
    6. Dado cadastro, 404 ou erro então o fundo é o degradê, o título usa Comic Neue e o apoio usa Nunito
    7. Dado `prefers-reduced-motion` então cadastro e páginas de status já estão visíveis, sem deslocamento
    8. Dado um link de lista compartilhada inválido então a mensagem de link inválido permanece na própria tela
  - **Done:** Cadastro, 404, erro, lista compartilhada e redução de movimento conferidos em 390 px e 1280 px.
  - **Resultado:** pass — o cadastro mostrou “Comece pelo que já tem em casa.” e o apoio; Apple e Google permaneceram no primeiro passo; o toque na Apple mostrou “O login com Apple ainda não está disponível.” Os três passos levaram a `/dashboard`. Com sessão, o 404 mostrou “Ir ao início” e voltou ao dashboard; sem sessão, mostrou “Ir para o login”. A falha de renderização mostrou “Algo deu errado” e Recarregar. Título em Comic Neue, apoio em Nunito, fundo no degradê verde. Com redução de movimento, cadastro, 404 e erro já estavam visíveis, sem `authEnter`. Com movimento permitido, o cadastro usou `authEnter` por 0,6 s. O link inválido da lista mostrou “Link inválido, expirado ou revogado”. Gate: `pnpm verify` passou.
  - **Achados:** O clique do browser no autocomplete da UF não gravava a opção; a seleção no roteiro usou `mousedown` no item, que é o evento que o MUI espera.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Mesma branch do redesign** — a spec 039 depende do tema e do layout de autenticação ainda não mergeados em `feat/ei-251-app-redesign`.
2. **Helper de entrada em `shared/lib`** — `StatusPage` vive em `shared/` e não pode importar `features/account`.
3. **Teste unitário sem Testing Library** — o web ainda não tem essa dependência; copy, destino do 404 e reporte do erro ficam em funções e constantes testáveis. A tela em si entra no roteiro do browser.
4. **Apple e Google no cadastro** — permanecem; o card só exige que continuem no primeiro passo.
5. **Gancho de falha só na validação** — a página de erro foi vista com um disparo temporário em desenvolvimento, removido antes de fechar o lote.

## Fora de escopo
- Texto de “esqueci a senha” e de “nova senha” — spec 039.
- Página própria para recurso da API que responde `404` dentro de uma rota válida — spec 039.
- Ligar o login da Apple — spec 039.
- Commit e PR — só se o usuário pedir.

## Follow-ups
- —
