# 017 — Tasks: Módulo do assistente

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-191 |
| CA-02 | EI-187, EI-191, EI-192 |
| CA-03 | EI-189, EI-192 |
| CA-04 | EI-189, EI-192 |
| CA-05 | EI-189, EI-192 |
| CA-06 | EI-190, EI-192 |
| CA-07 | EI-188, EI-192 |
| CA-08 | EI-189, EI-192 |
| CA-09 | EI-187, EI-192 |
| CA-10 | EI-197 (spec 018) |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-187-assistant-foundation` | EI-187, EI-188, EI-189, EI-190 | [#90](https://github.com/devRafaCoelho/estoque-inteligente/pull/90) |
| `feat/ei-191-assistant-routes` | EI-191, EI-192 | [#91](https://github.com/devRafaCoelho/estoque-inteligente/pull/91) |

---

## Fundação

- [x] **EI-187. Definir os contratos do chat**
  - **Atende:** CA-02, CA-09 (RF-02, RF-06)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Faltam os schemas do chat.
  - **Onde:** `packages/contracts/src/chat.ts` (novo).
  - **Fix:** Criar os schemas.
  - **Precedente:** `packages/contracts/src/notification.ts`.
  - **Conceito:** —
  - **Aceite:** O corpo do web legado é aceito.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/chat.spec.ts` (criar) + cenários:
    1. Dado `sessionId` nulo então é aceito.
  - **Done:** Schemas `ChatSessionQuery`, `ChatMessageRequest`, `ChatSessionResponse` e `ChatMessageResponse` em `chat.ts`.
  - **Resultado:** pass — `chat.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-188. Introduzir a porta `RateLimiter`**
  - **Atende:** CA-07 (RF-05)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** O limitador é uma classe concreta e ignora o chat.
  - **Onde:** `apps/api/src/shared/rate-limit/` (alterar).
  - **Fix:** Criar a porta assíncrona e ligar `AI_CHAT_DAILY_LIMIT`.
  - **Precedente:** `DailyRateLimiter`.
  - **Conceito:** Rate limit — `06-api-rest.md` §8
  - **Aceite:** Cotas de chat e parse independentes.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/rate-limit/rate-limit.spec.ts` (estender) + cenários:
    1. Dado cota de chat esgotada então parse segue livre.
  - **Done:** Porta `RateLimiter`, `InMemoryRateLimiter`, guard assíncrono e `AI_CHAT_DAILY_LIMIT` na configuração.
  - **Resultado:** pass — `rate-limit.spec.ts` e `config.spec.ts` passaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** A implementação assíncrona reaproveita os contadores de `DailyRateLimiter`, então as cotas continuam únicas.

- [x] **EI-189. Modelar contexto e ferramentas**
  - **Atende:** CA-03, CA-04, CA-05, CA-08 (RF-03)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** As ferramentas vivem no legado.
  - **Onde:** `apps/api/src/modules/assistant/domain/` e `application/` (novos).
  - **Fix:** Portar contexto, heurística e as cinco ferramentas.
  - **Precedente:** `modules/notifications/`.
  - **Conceito:** Hexagonal — `04-arquitetura.md` §4
  - **Aceite:** Ferramentas testadas em memória.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/assistant/application/assistant.spec.ts` (criar) + cenários:
    1. Dado "comprei 2kg de arroz" então rascunho.
  - **Done:** Contexto, heurística e propostas no domínio; cinco ferramentas `AssistantTool`; casos de uso `GetChatSession` e `SendChatMessage`.
  - **Resultado:** pass — `assistant.spec.ts`: 33 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** O contexto é montado uma vez e repassado às ferramentas.

- [x] **EI-190. Implementar o adapter de IA**
  - **Atende:** CA-06 (RF-04)
  - **Camada:** api
  - **Depende de:** EI-189
  - **Problema:** Falta um `LlmProvider`.
  - **Onde:** `apps/api/src/modules/assistant/adapters/out/gemini-llm-provider.ts` (novo).
  - **Fix:** Chamar `chat/completions` com ferramentas e prazo.
  - **Precedente:** `modules/inventory/adapters/out/ai/ai-client.ts`.
  - **Conceito:** Adapter — `04-arquitetura.md` §7
  - **Aceite:** Respostas e falhas são traduzidas.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/assistant/adapters/out/gemini-llm-provider.spec.ts` (criar) + cenários:
    1. Dado prazo esgotado então falha classificada.
  - **Done:** `GeminiLlmProvider` com ferramentas, prazo de 20 segundos e falhas classificadas por código.
  - **Resultado:** pass — `gemini-llm-provider.spec.ts`: 8 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Ferramenta desconhecida escolhida pelo modelo também cai nas regras fixas.

---

## API

- [x] **EI-191. Persistir conversas**
  - **Atende:** CA-01, CA-02 (RF-01, RF-02)
  - **Camada:** api
  - **Depende de:** EI-189
  - **Problema:** Falta o repositório.
  - **Onde:** `apps/api/src/modules/assistant/adapters/out/prisma-chat-repository.ts` (novo).
  - **Fix:** Implementar com Prisma.
  - **Precedente:** `PrismaNotificationRepository`.
  - **Conceito:** —
  - **Aceite:** Ordem e isolamento garantidos.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/assistant/adapters/out/prisma-chat-repository.int.spec.ts` (criar) + cenários:
    1. Dado aberturas paralelas então uma conversa.
  - **Done:** `PrismaChatRepository` com lock consultivo na criação e lock da conversa na gravação.
  - **Resultado:** pass — `prisma-chat-repository.int.spec.ts`: 5 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** O cursor aponta para a própria mensagem, o que preserva os microssegundos do Postgres.

- [x] **EI-192. Migrar as rotas do chat**
  - **Atende:** CA-02, CA-03, CA-04, CA-05, CA-06, CA-07, CA-08, CA-09 (RF-01 a RF-06)
  - **Camada:** api
  - **Depende de:** EI-191
  - **Problema:** As rotas seguem no legado.
  - **Onde:** `apps/api/src/modules/assistant/adapters/` (novo) e pontes legadas (remover).
  - **Fix:** Ligar os módulos, expor as rotas e remover as pontes.
  - **Precedente:** `NotificationsModule`.
  - **Conceito:** —
  - **Aceite:** Respostas dentro do contrato.
  - **Validação:** contract
  - **Teste:** `apps/api/test/assistant.int.spec.ts` (criar) + cenários:
    1. Dado limite atingido então 429.
  - **Done:** `AssistantModule`, `ChatController`, `ModulesHomeData` e `InventoryDraftProposals`; pontes do legado removidas.
  - **Resultado:** pass — `test/assistant.int.spec.ts`: 9 testes. Gate: `pnpm verify` passou.
  - **Achados:** `ShoppingListService.pendingItems` foi criado para ler a lista sem criá-la.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Validação de navegador única** no fim da etapa (EI-197).
2. **EI-191 e EI-192 no mesmo PR da remoção do legado** (EI-193 a EI-196), para não adaptar testes de paridade que sairiam logo em seguida.

## Fora de escopo
- Novas ferramentas — fora da spec.

## Follow-ups
- —
