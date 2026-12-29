# ADR-0016 — Fluxo spec → plano → execução com modos pair e agente

**Status:** substituída por ADR-0024
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O trabalho é feito com apoio de agente de IA. As skills globais `planejar-tasks` e `executar-tasks` foram feitas para o trabalho com Jira. Um loop autônomo em que o agente implementa tudo até os testes passarem tiraria a prática dos conceitos, que é o objetivo do projeto.

## Decisão
- Skills do projeto em `.cursor/skills/`: `especificar-feature` (spec + design + ADR), `planejar-feature` (tasks.md) e `executar-feature`.
- Toda task tem **modo**:
  - `pair` — tasks que praticam conceito novo: o usuário escreve o código central; o agente prepara testes, explica, dá dicas em degraus e revisa.
  - `agente` — trabalho mecânico: o agente implementa com loop de verificação (até 3 tentativas), sem enfraquecer testes ou lint.
- Todo conceito novo do design aparece em pelo menos uma task `pair`.
- Verificação automática (`pnpm verify`) vale nos dois modos; tasks rastreáveis aos critérios de aceite da spec (IDs `EI-NNN`).

## Alternativas consideradas
- **Loop autônomo para tudo** — rápido, mas o aprendizado se perde.
- **Sem agente** — mais lento em tarefas mecânicas sem ganho de aprendizado.
- **Usar as skills globais** — presas ao Jira e a ambientes da empresa; mudá-las afetaria o trabalho.

## Consequências
- Positivas: aprendizado onde importa, velocidade onde não importa; rastreio spec → task → commit.
- Negativas: tasks `pair` são mais lentas; exige disciplina para não pedir a solução pronta.
- Revisitar se: o objetivo do projeto deixar de ser aprendizado (aí ampliar o modo `agente`).
