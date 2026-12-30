# 033 — Tasks: Início e mapa de navegação

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-255 |
| CA-02 | EI-255 |
| CA-03 | EI-255 |
| CA-04 | EI-256 |
| CA-05 | EI-256 |
| CA-06 | EI-255 |
| CA-07 | EI-255 |
| CA-08 | EI-256 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-255, EI-256 | *(execução)* |

---

## Web

- [x] **EI-255. Novo mapa de navegação**
  - **Atende:** CA-01, CA-02, CA-03, CA-06, CA-07 (RF-01, RF-02, RF-03, RF-06, RF-07)
  - **Camada:** web
  - **Depende de:** EI-253
  - **Problema:** Entrada e Baixa ainda são destinos de primeiro nível.
  - **Onde:** `apps/web/src/app/navigation.ts`, `AppRouter.tsx`
  - **Fix:** Pílula Início/Estoque/Comprar/Lista/Mais; `/entrada` permanece o fluxo de compra.
  - **Precedente:** `navigation.ts`
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Mapa e destinos de alerta cobertos.
  - **Validação:** unit
  - **Teste:** `apps/web/src/app/navigation.spec.ts` (criar) + cenários:
    1. Dado o toque então a pílula não lista Entrada nem Baixa
    2. Dado um alerta de baixa de produto então o destino continua o produto
  - **Done:** Mapa em `navigation.ts`: pílula, Mais e sidebar.
  - **Resultado:** pass — `navigation.spec.ts` passou. No toque a pílula não lista Entrada nem Baixa. `/produtos/:id?baixa=1` abriu o diálogo Usei do produto.
  - **Achados:** A baixa de vários itens ficou em Mais no toque e num atalho da tela Estoque.
  - **Aprendizado:** Qualidade automatizada — `04-arquitetura.md` §8 — o mapa e o destino do alerta têm teste.

- [x] **EI-256. Início centrado na compra**
  - **Atende:** CA-04, CA-05, CA-08 (RF-04, RF-05, RN-01, RN-02, RNF-01)
  - **Camada:** web
  - **Depende de:** EI-255
  - **Problema:** O início não destaca a compra e o scanner desktop está desligado.
  - **Onde:** `apps/web/src/features/dashboard/pages/DashboardPage/DashboardPage.tsx`
  - **Fix:** Ação Comprar habilitada, críticos em seguida, aviso offline.
  - **Precedente:** `DashboardPage.tsx`
  - **Conceito:** —
  - **Aceite:** Comprar abre `/entrada` e não grava estoque.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado o início então Comprar está habilitado
  - **Done:** Início com saudação, Comprar, atenção, alertas e gasto do mês.
  - **Resultado:** pass — Comprar estava habilitado e abriu `/entrada` sem mudar saldo. Sem rede, o início avisou que a nota precisa de rede e o estoque em cache continuou consultável.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **`/entrada` continua sendo o fluxo Comprar** — a querystring antiga segue válida sem redirecionar o preview.

## Fora de escopo
- Motor de parse da nota.

## Follow-ups
- —
