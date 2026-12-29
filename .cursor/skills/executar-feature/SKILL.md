---
name: executar-feature
description: >-
  Executa as tasks do tasks.md de uma spec do Estoque Inteligente
  (docs/specs/<NNN>-<slug>/tasks.md). No modo pair, guia o usuário a escrever o
  código do conceito (testes primeiro, dicas progressivas, revisão); no modo
  agente, implementa com loop de verificação (gate + validação, até 3
  rodadas). Registra Resultado, Aprendizado, commits e ADRs. Use ao executar,
  implementar ou continuar tasks EI-xxx do Estoque Inteligente; neste projeto,
  preferir esta skill a executar-tasks (que é para trabalho com Jira).
---

# Executar feature

Terceira etapa: **especificar-feature → planejar-feature → executar-feature**.

## Antes de começar

1. Ler `tasks.md`, `design.md` e a task em foco (número pedido ou próxima `[ ]` cujas dependências estejam `[x]`).
2. Git (ADR-0017): usar a branch do grupo da task na tabela **Pull requests**. Se ainda não existir, criá-la a partir de `main` atualizada. Se a task depender de um PR ainda aberto, pedir ao usuário que faça o merge antes. Nunca commitar direto na `main`.
3. Marcar a task como `[~]`.
4. Seguir o fluxo do **Modo** do card.

## Modo `pair` — o usuário escreve o código central

Objetivo: o usuário praticar o conceito. O agente **não escreve a implementação central** sem pedido explícito.

1. **Contexto (curto).** Explicar o conceito aplicado a esta task em até ~10 linhas e apontar a seção do material citada em **Conceito**. Não reescrever o material.
2. **Preparar o terreno.** Criar os testes a partir dos cenários do card (devem falhar) e, se ajudar, as assinaturas vazias (interfaces, portas, DTOs). Se o usuário preferir escrever os testes, só listar os cenários.
3. **Usuário implementa.** Quando ele pedir ajuda, dar dicas em degraus: pergunta que guia → pista concreta (arquivo, API, padrão) → trecho mínimo. Subir um degrau por pedido.
4. **Verificar e revisar** quando o usuário disser que terminou:
   - rodar gate + validação do card;
   - revisar contra o design e as rules: correção, fronteiras entre camadas, nomes, SOLID, tratamento de erro, testes;
   - feedback em dois níveis: **corrigir** (bloqueia o aceite) e **sugestão** (melhoria opcional), cada um com o porquê;
   - o usuário ajusta; repetir até passar ou o usuário encerrar.
5. **Aprendizado.** Registrar no card 1–2 linhas: o que foi praticado e onde houve dificuldade (perguntar ao usuário se não estiver claro).

## Modo `agente` — loop de verificação

1. Implementar o mínimo para o aceite, seguindo o **Precedente** do card.
2. Rodar gate + validação do card.
3. Se falhar: ler o erro, corrigir a causa e rodar de novo. **Máximo de 3 rodadas.**
   - Proibido fazer passar enfraquecendo a verificação: apagar/pular teste, `@ts-ignore`, `any` para calar o tipo, desligar regra de lint. Se o teste estiver comprovadamente errado, corrigir o teste e explicar em Achados.
4. Passou → `[x]`. Três rodadas sem passar → `[!]` com o último erro em Resultado; pode seguir para a próxima task.
5. Mostrar ao usuário um resumo do que mudou (o usuário é o revisor humano).

## Gate

Rodar na raiz do repositório afetado: `pnpm verify` (typecheck + lint + lint de arquitetura + testes).
Se ainda não existir, rodar os scripts disponíveis (`typecheck`, `lint`, `test`) e registrar em Resultado quais checagens faltam. Não considerar `[x]` sem o gate disponível ter passado.

## Validação do card

| Tipo | Como provar |
|------|-------------|
| `unit` / `integration` / `contract` | Rodar o arquivo de teste do card; Resultado = comando + pass/fail |
| `browser` | Roteiro do card no browser do agente; Resultado = o observado |
| `manual` | Executar o comando ou a conferência do card; Resultado = o observado |
| `device` | Pedir ao usuário para executar o roteiro no Android e relatar; até lá, `[!]` com "aguardando teste em device" |

## Fechar a task

1. Atualizar o card: status, Done, Resultado, Achados, Aprendizado (pair).
2. Commit no padrão Conventional Commits com o ID: `feat(intake): confirm intake with idempotency key [EI-012]` (tipos: feat, fix, refactor, test, chore, docs). Em `pair`, commitar só depois que o usuário confirmar.
3. Decisão nova de arquitetura durante a task → criar ADR com o template de `especificar-feature/references/templates.md` e linkar no card.
4. Bug fora do escopo → Achados + Follow-up `[>]`; corrigir só se bloquear o aceite.
5. Tasks do grupo `[x]` → perguntar ao usuário se abre o PR para `main`. Registrar o link na tabela **Pull requests**. O merge é decisão do usuário e só acontece com o CI verde.
6. Todas as tasks `[x]` → spec e `tasks.md` com status concluído, no último PR. Atualizar `docs/specs/README.md` e `docs/00-status-atual.md`; se a etapa terminou, também o registro em `docs/06-aprendizado.md`.

## Regras

- Escopo fechado ao card.
- Status honesto: nunca `[x]` sem gate e validação passando; nunca deixar `[~]` ao encerrar.
- Lote com várias tasks: falha registrada em uma não impede iniciar a próxima, desde que as dependências dela estejam `[x]`.
- Segredos: nunca exibir valor em terminal, chat ou retrato de página. Em painéis, preferir que o usuário cole o segredo.
- Ao fim do lote: listar tasks `[x]`, `[!]` (com motivo) e follow-ups.
