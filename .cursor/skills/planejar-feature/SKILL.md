---
name: planejar-feature
description: >-
  Gera o tasks.md de uma spec aprovada do Estoque Inteligente
  (docs/specs/<NNN>-<slug>/), com cards rastreáveis aos critérios de aceite,
  camada, validação (unit, integration, contract, browser, device), conceito
  estudado. Use ao planejar ou quebrar em tasks uma feature, módulo
  ou migração do Estoque Inteligente; neste projeto, preferir esta skill a
  planejar-tasks (que é para trabalho com Jira). Não implementa código.
---

# Planejar feature

Segunda etapa: **especificar-feature → planejar-feature → executar-feature**.
Só planeja. Não implementa.

## Antes de começar

1. A spec precisa estar com status `aprovada`. Se não estiver, parar e sugerir `especificar-feature`.
2. Ler `spec.md`, `design.md` e os ADRs linkados.
3. Investigar o código real que será tocado (arquivos e linhas, precedentes, testes existentes).
4. Para o campo **Conceito**, usar o mapa de conceitos de `docs/06-aprendizado.md`.

## Fluxo

1. Quebrar o design em tasks pequenas (uma task = um commit revisável; idealmente < 1 dia).
2. Numerar com ID global `EI-<NNN>`: procurar o maior ID em `docs/specs/**/tasks.md` e continuar.
3. Ordenar por dependência. Fundações primeiro: contrato → domínio → persistência → API → front.
   Agrupar as tasks em PRs curtos (ADR-0017): uma task ou poucas tasks relacionadas por PR, cada PR deixando a `main` funcionando. Registrar os grupos na tabela **Pull requests**.
4. Preencher cada card com o template de [references/card.md](references/card.md).
5. **Escolher a validação** de cada task e distribuir os conceitos (ver abaixo).
6. Fechar com Decisões, Fora de escopo e o checklist.
7. Gravar em `docs/specs/<NNN>-<slug>/tasks.md`.

## Conceitos

O agente implementa todas as tasks (ADR-0024). Todo conceito do design aparece no campo **Conceito** de pelo menos uma task.

## Validação

| Tipo | Prova |
|------|-------|
| `unit` | Domínio / caso de uso com adapters em memória |
| `integration` | Repositório ou módulo contra Postgres real (container local) |
| `contract` | Resposta da API valida contra o schema Zod de `packages/contracts` |
| `browser` | Fluxo no web app pelo browser do agente |
| `device` | Fluxo no app Capacitor (Android); o usuário executa e relata |
| `manual` | Configuração de ambiente, CI ou painel que nenhum tipo acima prova; comando ou conferência com saída esperada |

Preferir o tipo mais barato que prova o aceite. Toda task também passa pelo **gate** do pacote afetado (typecheck, lint, lint de arquitetura e testes); se o gate ainda não existir, registrar no card quais checagens faltam.

## Regras

- Todo card aponta para pelo menos um `CA-xx` da spec; todo `CA-xx` é coberto por algum card.
- Campos objetivos; status só `[ ]` no planejamento.
- Não inventar escopo fora da spec: vira "Fora de escopo" ou pergunta.
- Prosa curta. Decisões tomadas no planejamento vão para "Decisões".

## Ao terminar

Responder com: caminho do `tasks.md`, número de tasks, cobertura dos CA, conceitos aplicados e a primeira task sugerida.
