# 014 — Design: Módulo da lista de compras

## Estilo arquitetural
**Escolha:** camadas com Strategy nas regras de sugestão e consumo de eventos.
**Por quê:** a maior parte é CRUD sobre uma lista; a variação está nas regras de sugestão.
**Por que não um serviço único com condicionais:** cada regra nova mexeria no fluxo de geração. **Por que não hexagonal:** não há agregado com invariantes fortes nem integração própria; a leitura de texto é emprestada de `inventory`.

## Estrutura

```
modules/shopping/
├── shopping.module.ts
├── shopping-data.module.ts        # colaboradores sem dependência de catalog
├── shopping-list.controller.ts
├── shopping-share.controller.ts
├── shopping-list.service.ts
├── shopping-share.service.ts
├── shopping-sync.consumer.ts      # reage aos eventos
├── shopping-list.repository.ts
├── shopping-share.repository.ts
├── suggestions/                   # SuggestionRule e implementações
├── list-items.ts                  # junção e ordenação
└── spend-estimate.ts
```

`ShoppingDataModule` fornece `ProductListCleanup` a `catalog` e o `HouseholdDataAttacher` a `household`. Fica separado para não criar ciclo, no mesmo molde de `InventoryLedgerModule`.

## Modelo de domínio
- Entidades: `ShoppingList`, `ShoppingListItem`, `ShoppingListShare`.
- Estratégias: `SuggestionRule.suggest(product)` implementada por `OutOfStockRule` e `LowStockRule`. Vence a de maior prioridade.
- Eventos consumidos: `IntakeConfirmed` e `StockOutConfirmed`, como `shopping.sync-list`.

## Colaboração
- `CatalogDirectoryService.listActive` e `findManyByIds` para produtos.
- `AccountDirectoryService` para o modo de exibição.
- `HouseholdScopeResolver.isOwner` para autorizar o compartilhamento.
- `ItemTextReader`, de `inventory`, para ler texto livre.

## Contratos da API
| Método | Rota | Request | Response | Erros | Idempotente |
|--------|------|---------|----------|-------|-------------|
| GET | `/api/shopping-lists/active` | — | `ShoppingListResponse` | 401 | — |
| GET | `/api/shopping-lists/suggestions-preview` | `mode` | `ShoppingSuggestionsResponse` | 400 | — |
| POST | `/api/shopping-lists/generate` | `ShoppingListGenerateRequest` | `ShoppingListResponse` | 422 | não |
| PATCH | `/api/shopping-lists/view-mode` | `ShoppingViewModeRequest` | `ShoppingListResponse` | 422 | sim |
| POST | `/api/shopping-lists/items` | `ShoppingItemAddRequest` | `ShoppingItemAddResponse` | 404, 422 | não |
| PATCH | `/api/shopping-lists/items/:id` | `ShoppingItemUpdateRequest` | `ShoppingItemResponse` | 404, 422 | sim |
| DELETE | `/api/shopping-lists/items` | — | `ShoppingListResponse` | 401 | sim |
| DELETE | `/api/shopping-lists/items/:id` | — | `ShoppingItemDeleteResponse` | 404 | não |
| GET | `/api/shopping-lists/shares` | — | `ShoppingShareListResponse` | 401 | — |
| POST | `/api/shopping-lists/shares` | — | `ShoppingShareCreateResponse` | 403, 404 | não |
| DELETE | `/api/shopping-lists/shares/:shareId` | — | `ShoppingShareRevokeResponse` | 403, 404 | não |
| GET | `/api/shopping-lists/shares/public/:token` | — | `SharedShoppingListResponse` | 404, 410 | — |
| PATCH | `/api/shopping-lists/shares/public/:token/items/:itemId` | `SharedShoppingItemUpdateRequest` | `SharedShoppingItemResponse` | 404, 410, 422 | sim |

Schemas em `packages/contracts/src/shopping-list.ts`.

## Banco
- **Migrations:** nenhuma.
- **Índices:** os únicos parciais de lista ativa e `idx_shopping_list_items_list` bastam.
- **Concorrência:** toda escrita trava a linha da lista (`FOR NO KEY UPDATE`). A criação usa `ON CONFLICT DO NOTHING`.
- **Lote:** `createManyAndReturn` e um `UPDATE … FROM (VALUES …)`.

## Saída do legado
Saem rotas, controllers, serviços, repositórios, DTO, schemas e `shoppingListSpend`, além das implementações transitórias. Os cenários dos testes legados passam para o módulo novo.

## Observabilidade
- **Logs:** `shopping.list_generated`, `shopping.list_synced`, `shopping.share_created`, `shopping.share_revoked`, só com ids e contagens.
- **Métricas:** Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Estratégias, junção, estimativa e sincronização |
| integration | Concorrência e colaboradores |
| contract | Todas as rotas, compartilhamento e assistente |
| browser | Tela da lista e link público no fim da etapa |

## Conceitos aplicados
- Strategy — `04-arquitetura.md` §7 — `SuggestionRule`.
- Camadas — `04-arquitetura.md` §3 — controller, service e repository.
- Eventos de domínio — `04-arquitetura.md` §7 — `shopping-sync.consumer`.
- N+1 — `07-banco-de-dados.md` §4 — gravação em lote.
- Transações e concorrência — `07-banco-de-dados.md` §5 — lock da lista.
- Segurança — `06-api-rest.md` §8 — token do link e visão pública.

## Decisões
1. **Itens comprados saem da lista** em vez de serem marcados: a tela principal do web não grava marcações, e itens marcados se acumulariam.
2. **Inclusão automática só em listas geradas por regras**, para respeitar quem mantém a lista à mão.
3. **A baixa consulta o saldo atual**, então a ordem de entrega não importa.
4. **O escopo do evento é resolvido na entrega.** Se a pessoa criou uma casa nesse meio-tempo, vale a casa; se saiu da casa do evento, ele é ignorado.
5. **Item manual com o mesmo nome e a mesma unidade de um produto ativo é vinculado a ele**, o que melhora a estimativa.
6. **Vínculo com produto alheio é recusado**; o legado aceitava qualquer id.
7. **A prévia não cria a lista.**
8. **Links de uma conta excluída são revogados**, e o link deixa de valer se quem o criou não tem mais acesso à lista.
9. **Texto livre não reconhecido** vira um item com até 200 caracteres.

## Riscos
- Remover um item comprado só em parte — se o estoque continuar baixo, a prévia volta a sugeri-lo.
- Ajustes manuais numa sugestão pendente são recalculados após uma baixa do mesmo produto — é o mesmo que gerar de novo já fazia.
