# ADR-0017 — Branches curtas com pull request e CI obrigatório

**Status:** aceita
**Data:** 2026-12-29
**Origem:** conversa sobre o fluxo de branches e deploy

## Contexto
Hoje os repositórios legados da API e do web têm só a `main`, sem CI, e cada push nela vai direto para produção. A Etapa 1 cria o monorepo ([ADR-0003](./0003-monorepo-com-contratos-compartilhados.md)) e o CI, então é preciso definir como o código chega à `main`.

O projeto tem um único desenvolvedor, com apoio de agente de IA ([ADR-0016](./0016-fluxo-spec-plano-execucao.md)), uso pessoal e custo zero, sem ambiente de staging ([ADR-0011](./0011-hospedagem-custo-zero-uso-pessoal.md)).

## Decisão
- A `main` é a **única branch permanente** e está sempre pronta para deploy.
- Cada mudança nasce numa **branch curta**, criada a partir da `main`, que cobre uma task ou um pequeno grupo de tasks e é apagada depois do merge.
- Toda mudança entra na `main` por **pull request**. O GitHub Actions roda `pnpm verify` e o build em cada PR.
- A proteção da `main` no GitHub exige PR e **CI verde** para liberar o merge. Não há exigência de aprovação de outra pessoa; o próprio desenvolvedor revisa o PR.
- O merge na `main` dispara o deploy. No Render, o deploy automático espera o CI passar ("After CI Checks Pass").
- Antes do merge, o teste manual acontece no ambiente local, com o Postgres em container ou a branch `dev` do Neon. O preview da Vercel serve de apoio para mudanças no web.

A decisão vale a partir do monorepo. A configuração é feita na Etapa 1 do [roadmap](../05-roadmap.md#etapa-1--fundação-do-monorepo).

## Alternativas consideradas
- **`main` + `dev` permanentes (GitFlow)** — dobra os merges de cada mudança e permite que trabalho se acumule fora da produção. Para ter valor, a `dev` precisaria de uma API publicada própria, e um segundo serviço no Render consumiria as mesmas horas gratuitas mensais do workspace.
- **Push direto na `main`** — mais simples, mas leva código quebrado para produção e tira o momento de revisão do que o agente escreveu.
- **Uma branch por spec** — uma spec com várias tasks vira uma branch longa e um PR grande, difícil de revisar.

## Consequências
- Positivas: mudanças pequenas e fáceis de revisar e reverter; o CI barra erros antes da produção; nenhum custo ou ambiente extra.
- Negativas / custos aceitos:
  - Cada PR precisa deixar a `main` funcionando, mesmo no meio de uma spec. Mudanças de schema seguem expand/contract ([ADR-0008](./0008-postgres-neon-prisma-migrations.md)).
  - São mais PRs, e uma task que depende de outra espera o merge da anterior.
  - O preview da Vercel não tem API própria. Se apontar para a API de produção, usa dados reais e exige liberar a origem no CORS; a spec da Etapa 1 define esse comportamento.
  - No GitHub Free, a proteção de branch só é aplicada em repositório público. Se o monorepo for privado, o bloqueio do merge fica por disciplina, e o Render continua esperando o CI.
  - As skills `planejar-feature` e `executar-feature`, que hoje usam uma branch por spec, precisam ser ajustadas na Etapa 1.
- Revisitar se: outras pessoas passarem a usar o app e for preciso um ambiente de homologação fixo ([07-futuro.md](../07-futuro.md)), ou se entrar outro desenvolvedor (aí exigir aprovação no PR).
