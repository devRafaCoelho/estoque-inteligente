# ADR-0024 — O agente escreve todo o código no fluxo spec → plano → execução

**Status:** aceita
**Data:** 2026-12-29
**Origem:** conversa de 2026-12-29, antes da Etapa 3. Substitui o [ADR-0016](./0016-fluxo-spec-plano-execucao.md).

## Contexto
O ADR-0016 dividia as tasks entre o modo `pair`, em que o usuário escrevia o código central, e o modo `agente`. Nas Etapas 0 a 2, o usuário pediu que o agente executasse todas as tasks, e agora definiu que será sempre assim.

## Decisão
- O fluxo continua com as skills `especificar-feature`, `planejar-feature` e `executar-feature` em `.cursor/skills/`.
- O agente implementa todas as tasks, com loop de verificação de até 3 rodadas, sem enfraquecer testes ou lint. Os cards deixam de ter o campo **Modo**.
- O usuário aprova as specs, revisa o resultado e decide os merges.
- Toda task continua rastreável aos critérios de aceite (IDs `EI-NNN`) e passa por `pnpm verify`.
- Os conceitos do design continuam registrados nos cards. Ao concluir um card com conceito, o agente anota onde ele aparece no código e por que foi aplicado assim.

## Alternativas consideradas
- **Manter o modo `pair` e dispensá-lo a cada etapa** — repete a mesma decisão e deixa as regras em desacordo com a prática.
- **Remover também os conceitos** — o usuário dispensou escrever o código, e as referências continuam úteis para entender o projeto.

## Consequências
- Positivas: fluxo mais simples e coerente com o uso real.
- Negativas / custos aceitos: o aprendizado passa a vir da leitura e da revisão do código, sem prática direta de escrita.
- O que faria revisitar a decisão: o usuário querer voltar a implementar partes do projeto.
