# 032 — Tasks: Base visual e shell do app

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (web em http://localhost:5173)
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-252, EI-253 |
| CA-02 | EI-251, EI-253 |
| CA-03 | EI-251, EI-253 |
| CA-04 | EI-253 |
| CA-05 | EI-252, EI-253 |
| CA-06 | EI-251 |
| CA-07 | EI-254 |
| CA-08 | EI-253 |
| CA-09 | EI-252 |
| CA-10 | EI-254 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-251 a EI-254 | *(execução)* |

---

## Web

- [x] **EI-251. Tokens e escolha do shell**
  - **Atende:** CA-02, CA-03, CA-06 (RF-02, RF-05, RNF-03)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** O visual ainda é de painel e o breakpoint ignora o tipo de ponteiro.
  - **Onde:** `apps/web/src/shared/ui/theme.ts`, `apps/web/src/app/layout/shellMode.ts` (novo)
  - **Fix:** Atualizar tokens de app e decidir pílula × sidebar por largura e ponteiro.
  - **Precedente:** `theme.ts` e `headerUtils.ts`
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Função pura de shell coberta por teste; MUI continua a base.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/lib/shellMode.spec.ts` (criar) + cenários:
    1. Dado 390 px então o shell é de toque
    2. Dado 1280 px com ponteiro fino então o shell é desktop
    3. Dado 1280 px com ponteiro grosso então o shell é de toque
  - **Done:** Tokens de app e `resolveShellMode` em `shared/lib/shellMode.ts`.
  - **Resultado:** pass — `shellMode.spec.ts` cobre 390 px, 1280 px fino e 1280 px grosso. Gate: `pnpm verify` passou.
  - **Achados:** O teste e o helper saíram de `app/layout` para `shared/lib` porque features não importam `app/`.
  - **Aprendizado:** Adapter — `04-arquitetura.md` §7 — a escolha do shell fica numa função pura, e o layout só lê o resultado.

- [x] **EI-252. Pílula flutuante e folha Mais**
  - **Atende:** CA-01, CA-05, CA-09 (RF-01, RF-04, RNF-01, RNF-02, RNF-04)
  - **Camada:** web
  - **Depende de:** EI-251
  - **Problema:** A navegação inferior está colada na borda.
  - **Onde:** `apps/web/src/app/layout/FloatingBottomNav/` (novo)
  - **Fix:** Pílula flutuante, área segura, alvos de 44 px e respeito a reduced motion.
  - **Precedente:** `BottomNav.tsx`
  - **Conceito:** —
  - **Aceite:** Pílula e folha Mais renderizam no toque.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/lib/shellMode.spec.ts` (estender) + cenários:
    1. Dado reduced motion então a transição da pílula fica desligada
  - **Done:** `FloatingBottomNav` com pílula, área segura, alvos grandes e folha Mais.
  - **Resultado:** pass — reduced motion desliga a transição. No browser em 390 px a pílula mostrou Início, Estoque, Comprar, Lista e Mais, e a folha Mais abriu com os destinos secundários.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-253. Montar o shell autenticado**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-05, CA-08 (RF-01, RF-02, RF-03, RN-01, RN-02)
  - **Camada:** web
  - **Depende de:** EI-252
  - **Problema:** O layout autenticado ainda usa AppBar e BottomNavigation.
  - **Onde:** `apps/web/src/app/layout/AppLayout/AppLayout.tsx`
  - **Fix:** Topo de toque, sidebar no desktop, pílula no toque e aviso offline visível.
  - **Precedente:** `AppLayout.tsx` e `Header.tsx`
  - **Conceito:** —
  - **Aceite:** Rotas autenticadas usam o shell novo.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado 390 px então a pílula aparece
    2. Dado 1280 px então a sidebar aparece
  - **Done:** `AppLayout` usa topo de toque, pílula abaixo de 1024 px ou ponteiro grosso, e sidebar no desktop fino.
  - **Resultado:** pass — em 390 px e 768 px a pílula apareceu sem sidebar; em 1280 px com ponteiro fino a sidebar apareceu sem pílula. O aviso offline ficou visível acima do conteúdo.
  - **Achados:** O `py` do MUI anulava o `pb` e a pílula cobria ações no fim da página. O padding inferior passou a ser declarado sozinho.
  - **Aprendizado:** —

- [x] **EI-254. Login em coluna única e botão Apple**
  - **Atende:** CA-07, CA-10 (RF-06, RF-07)
  - **Camada:** web
  - **Depende de:** EI-251
  - **Problema:** Login no celular ainda é split de sistema, e o botão Apple some sem Client ID.
  - **Onde:** `AuthSplitLayout.tsx`, `AppleSignInButton.tsx`, `SocialAuthButtons.tsx`
  - **Fix:** Coluna única no toque; botão Apple sempre visível e inerte sem configuração.
  - **Precedente:** `SocialAuthButtons.tsx`
  - **Conceito:** —
  - **Aceite:** Login mobile em coluna única; Apple visível sem chamar a API.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado login em 390 px então o formulário ocupa a tela
    2. Dado Apple sem Client ID então o botão aparece e não autentica
  - **Done:** Login em coluna única no toque; botão Apple sempre visível.
  - **Resultado:** pass — em 390 px o login ficou em coluna única. O botão Apple apareceu e mostrou “O login com Apple ainda não está disponível.”, sem chamar `/api/auth/apple`.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Uma branch para a Etapa 12** — as specs dependem umas das outras e o app precisa continuar usável no meio.

## Fora de escopo
- Modo escuro e troca de biblioteca de UI.

## Follow-ups
- —
