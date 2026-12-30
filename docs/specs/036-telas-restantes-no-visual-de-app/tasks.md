# 036 — Tasks: Telas restantes no visual de app

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local
**Status geral:** concluído

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-261 |
| CA-02 | EI-261 |
| CA-03 | EI-261 |
| CA-04 | EI-261 |
| CA-05 | EI-261 |
| CA-06 | EI-261 |
| CA-07 | EI-261 |
| CA-08 | EI-261 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-251-app-redesign` | EI-261 | *(execução)* |

---

## Web

- [x] **EI-261. Lista, financeiro, chat, alertas, conta e baixa**
  - **Atende:** CA-01 a CA-08 (RF-01 a RF-06, RN-01 a RN-03, RNF-01)
  - **Camada:** web
  - **Depende de:** EI-253, EI-260
  - **Problema:** As telas restantes quebrariam o visual novo.
  - **Onde:** páginas de shopping, finance, chat, notifications, account e stock-out
  - **Fix:** Mesmo ritmo de título, cartão e estado vazio; lista pública sem shell.
  - **Precedente:** `EmptyState.tsx`
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Rotas restantes usam o shell novo, salvo a lista compartilhada.
  - **Validação:** browser
  - **Teste:** Roteiro no browser + cenários:
    1. Dado lista, financeiro e chat então a pílula permanece
    2. Dado lista compartilhada sem login então não há pílula
  - **Done:** Lista, financeiro, chat, alertas, conta e baixa de vários itens no shell novo.
  - **Resultado:** pass — no toque essas rotas mantiveram a pílula. Marcar o item da lista gravou. O financeiro em 390 px mostrou os 12 meses sem rolagem horizontal. A proposta do chat foi ao preview sem gravar. A baixa por texto chegou ao preview. A lista compartilhada abriu sem login, sem pílula e sem sidebar.
  - **Achados:** A exclusão de conta pediu digitar EXCLUIR e o botão ficou desabilitado até lá; a exclusão em si não foi concluída para preservar a conta local de teste. O alerta de estoque zerado do produto recém-criado, já conhecido, apareceu enquanto o rascunho ainda estava aberto.
  - **Aprendizado:** Adapter — `04-arquitetura.md` §7 — as telas reaproveitam o shell e os fluxos atuais; só a apresentação mudou.

---

## Decisões tomadas
1. **Sem reescrita das regras** — só apresentação e shell.

## Fora de escopo
- iOS e landing page.

## Follow-ups
- —
