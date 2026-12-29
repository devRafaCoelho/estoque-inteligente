# ADR-0001 — Registrar decisões de arquitetura em ADRs

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O projeto vai ser reestruturado em etapas, com objetivo explícito de aprendizado. Decisões tomadas em conversa se perdem, e a documentação anterior misturava estado atual, plano e decisão no mesmo texto.

## Decisão
Toda decisão que afeta mais de uma feature, é difícil de reverter ou rejeita uma alternativa relevante vira um ADR curto em `docs/adr/`, numerado e imutável depois de aceito.

## Alternativas consideradas
- **Decisões dentro dos documentos gerais** — o motivo some quando o texto é atualizado.
- **Só no histórico do git** — difícil de achar e de explicar.

## Consequências
- Positivas: cada escolha tem o porquê e o custo aceito registrados; material direto para entrevistas.
- Negativas: um arquivo a mais por decisão.
- Revisitar se: os ADRs virarem burocracia para decisões triviais (aí restringir o critério).
