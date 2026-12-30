# 036 — Design: Telas restantes no visual de app

## Estilo arquitetural
**Escolha:** só apresentação nas features existentes. Sem mudança de estilo na API.
**Por quê:** lista, financeiro, chat, alertas e conta já têm comportamento estável.
**Por que não reescrever as features:** o risco é regressão de regra, não falta de tela.

## Modelo de domínio
Sem mudança.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem mudança.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | estados vazios compartilhados, se extraídos para `shared/ui` |
| browser | CA-01 a CA-08; lista compartilhada sem sessão |

## Conceitos aplicados
- Adapter — `04-arquitetura.md` §7 — compartilhar e voz continuam via `platform/`.

## Decisões
1. **Ordem** — esta spec entra por último, depois do shell e dos fluxos principais, para o app já ser usável no meio da etapa.
2. **Lista no mercado** — priorizar toque grande no item e modo papel; ações de compartilhar ficam no topo, em ícones.
3. **Chat** — compositor fixo acima da pílula; a pílula some com o teclado aberto (já na spec 032).
4. **Lista pública** — layout próprio, sem shell autenticado.

## Riscos
- A lista em modo papel usa Caveat — preservar, para não perder o único gesto já “de app” que existe hoje.
- Preview da baixa offline precisa continuar alcançável a partir do Estoque e do produto.
