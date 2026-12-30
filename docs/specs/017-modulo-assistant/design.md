# 017 — Design: Módulo do assistente

## Estilo arquitetural
**Escolha:** hexagonal.
**Por quê:** o provedor de IA, o limitador e os dados dos outros módulos são dependências externas que precisam ser trocadas em teste e, no caso da IA, desligadas.
**Por que não camadas:** acoplaria o fluxo ao SDK e dificultaria testar as ferramentas. **Por que não um agente com várias rodadas:** o legado executa uma ferramenta por mensagem, o que basta e custa uma chamada.

## Modelo de domínio
- Entidades: `ChatSession` e `ChatMessage`.
- Regras puras: montagem do contexto, resposta determinística, escolha heurística da ferramenta e montagem das propostas.
- Sem eventos de domínio.

## Portas e adapters
| Porta | Tipo | Adapters |
|-------|------|----------|
| `LlmProvider` | saída | `GeminiLlmProvider` (API compatível com OpenAI, via `fetch`) |
| `ChatRepository` | saída | `PrismaChatRepository` |
| `HomeData` | saída | `ModulesHomeData`, sobre `CatalogDirectoryService`, `ShoppingListService` e `FinanceReader` |
| `DraftProposals` | saída | `InventoryDraftProposals`, sobre `IntakeDraftsFacade` |
| `RateLimiter` | saída | `InMemoryRateLimiter`, em `shared/rate-limit` |

Casos de uso: `GetChatSession` e `SendChatMessage`. Cada ferramenta implementa `AssistantTool`.

## Contratos da API
| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/api/chat/session` | `ChatSessionQuery` | `ChatSessionResponse` | 401, 422 | — |
| POST | `/api/chat/messages` | `ChatMessageRequest` | `ChatMessageResponse` | 401, 404, 422, 429 | não |

Schemas em `packages/contracts/src/chat.ts`. `cursor` e `nextCursor` são aditivos e permitem buscar mensagens anteriores.

## Banco
- Migrations e índices: nenhum.
- Transação / concorrência: a criação da primeira conversa usa lock consultivo por pessoa. Pergunta e resposta são gravadas juntas, com horários distintos para manter a ordem.

## Observabilidade
- Logs: `assistant.replied` (ferramenta e origem), `assistant.llm_fallback`, `assistant.tool_failed`.
- Métricas: Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Contexto, heurística, ferramentas, caso de uso e adapter de IA |
| integration | Repositório de conversas |
| contract | Rotas, limite e integração com os módulos |
| browser | Chat no web local, no fim da etapa |

## Conceitos aplicados
- Hexagonal e Adapter — `04-arquitetura.md` §4, §7 — `LlmProvider` e adapters dos módulos.
- Rate limit — `06-api-rest.md` §8 — porta `RateLimiter`.

## Decisões
1. **`RateLimiter` assíncrono em `shared/rate-limit`**, para aceitar Redis no futuro. O guard HTTP consome a cota antes da validação, como no legado, e a implementação em memória compartilha os contadores existentes.
2. **Contexto montado uma vez por mensagem.** O legado o montava duas vezes.
3. **Heurística financeira corrigida.** A expressão do legado não reconhecia "gastei", "financeiro" nem "sugestões".
4. **Pergunta e resposta gravadas juntas**, para não deixar mensagem sem resposta.
5. **Aprovação** por delegação do usuário.

## Riscos
- O modelo pode devolver argumentos inválidos — as ferramentas validam os tipos e usam a mensagem original quando falta texto.
