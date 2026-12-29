# 010 — Design: Baixa de estoque

## Estilo arquitetural
**Escolha:** hexagonal, no mesmo módulo das specs [008](../008-dominio-inventory/design.md) e [009](../009-entrada-texto-foto-nf/design.md).
**Por quê:** a baixa reutiliza o leitor de texto, o casamento de itens e o mecanismo de saldo, e tem invariantes próprias no agregado `StockOut`.
**Por que não camadas só para a baixa:** misturaria dois estilos no mesmo módulo e duplicaria o acesso ao saldo. **Por que não algo mais complexo:** não há integração nova que justifique outra estrutura.

## Estrutura
Novos arquivos nas pastas existentes de `modules/inventory/`:

- `application/use-cases/`: `ParseStockOutText`, `CreateStockOutDraft`, `ListStockOuts`, `GetStockOut`, `UpdateStockOut`, `CancelStockOut`, `ClearStockOutDrafts`, `QuickConsume`, `QuickMarkOut`.
- `adapters/in/http/`: `stock-outs.controller.ts` e `quick-stock-out.controller.ts`.
- `adapters/out/persistence/prisma-stock-out.repository.ts`.

## Modelo de domínio
- **Agregados:** `StockOut` e `StockBalance`, da spec 008.
- **Value objects:** `Quantity`.
- **Invariantes:** as da spec 008. Os atalhos usam `StockBalance.decrease` sem permissão de exceder e `StockBalance.empty`.
- **Eventos de domínio:** nenhum novo.

## Portas e adapters

| Porta | Tipo | Adapters |
|-------|------|----------|
| `StockOutRepository` | saída | `PrismaStockOutRepository` |
| `StockAlerts` | saída | implementação transitória existente em `legacy-bridge/compat/` |
| `TextParser`, `ProductMatcher`, `ProductCatalog`, `StockLedger`, `UnitOfWork` | saída | os das specs 008 e 009 |

`ProductCatalog` também devolve a representação do produto usada na resposta dos atalhos, para que o cálculo de `stockStatus` continue só no catálogo.

## Contratos da API

| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/api/stock-outs` | `StockOutListQuery` | `StockOutListResponse` | 400, 422 | sim |
| POST | `/api/stock-outs` | `StockOutCreateRequest` | `201 StockOutResponse` | 404, 422 | não |
| POST | `/api/stock-outs/clear-drafts` | — | `DraftClearResponse` | — | sim |
| POST | `/api/stock-outs/parse-text` | `StockOutParseTextRequest` | `201 StockOutResponse` | 422, 429 | não |
| GET | `/api/stock-outs/:id` | — | `StockOutResponse` | 404 | sim |
| PATCH | `/api/stock-outs/:id` | `StockOutUpdateRequest` | `StockOutResponse` | 400, 404, 422 | sim |
| POST | `/api/stock-outs/:id/cancel` | — | `StockOutResponse` | 400, 404 | não |
| POST | `/api/products/:id/consume` | `ProductConsumeRequest` | `ProductResponse` | 400, 404, 422 | não |
| POST | `/api/products/:id/mark-out` | — | `ProductResponse` | 404 | sim |

Schemas em `packages/contracts/src/stock-out.ts`, seguindo `stockOutSchemas.js`, `stockOutDto.js` e `productSchemas.js`. `ProductResponse` é `{ product: Product }`.

- `StockOutCreateRequest`: `{ source?: 'manual' | 'nudge', items: [{ productId, quantity? }] }`. Nome e unidade vêm do produto.
- `availableQty` e `warning` continuam aceitos na entrada e são ignorados.
- A listagem segue as regras da spec 009.
- `POST /api/stock-outs/:id/confirm` continua no legado até a spec 011.

## Banco
- **Migrations e índices:** nenhum novo.
- **Transações:** as mesmas regras da spec 009 para rascunhos. Cada atalho roda numa transação que trava o produto, grava saldo e movimentação e atualiza a estimativa.
- **Auditoria:** origens `quick_consume` e `quick_mark_out`.
- As notas das movimentações continuam "Baixa manual" (ou a informada) e "Marcado como acabou".

## Saída do legado
Saem as rotas migradas, `productRoutes`, `ProductController`, `ProductService`, `StockOutService` e `ProductMatcherService`. `stockOutRoutes` e `StockOutController` ficam só com `confirm`. `ConsumptionEstimateService`, `StockMovementRepository`, `ProductRepository` e `productDto` ficam para o monitor, o painel e os demais serviços. A ponte do assistente ganha a criação de rascunhos de baixa. O teste do catálogo que esperava os atalhos no legado passa a esperá-los no Nest.

## Observabilidade
- **Logs:** `inventory.stock_out_drafted` (origem, contagens), `inventory.quick_stock_out` (tipo, `productId`, `userId`), `inventory.alerts_failed`.
- **Métricas:** Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Casos de uso com adapters em memória, avisos e quantidade padrão |
| integration | Repositório, concorrência dos atalhos, contagem de consultas |
| contract | Cada rota no processo único, limite compartilhado e ponte do assistente |
| e2e | `apiFlow.test.mjs` sem mudanças |
| browser | Rascunho de baixa e atalhos no web local |

## Conceitos aplicados
- DDD — `04-arquitetura.md` §7 — avisos e regras no agregado `StockOut`.
- Substituição de Liskov — `04-arquitetura.md` §2 — o mesmo `TextParser` atende entrada e baixa.
- Transações e concorrência — `07-banco-de-dados.md` §5 — atalhos simultâneos.
- Autorização por objeto — `06-api-rest.md` §8 — produtos e baixas fora do escopo.

## Decisões
1. **Atalhos mantidos temporariamente** ([ADR-0026](../../adr/0026-atalhos-de-baixa-durante-a-migracao.md)).
2. **Saldo disponível calculado no servidor.** O valor enviado pelo cliente podia estar velho ou errado.
3. **Origem `chat` nas propostas do assistente.** O valor já existia no banco, mas o legado gravava `natural_language`. O web não depende dele.
4. **Quantidade padrão 1** sem sugestão, igual ao que o web faz hoje nos lembretes.
5. **A unidade do item lido é mantida**, como no legado.
6. **O aviso considera cada item isoladamente**, como o web calcula. Na confirmação, itens repetidos do mesmo produto são aplicados em sequência.
7. **`note` do atalho** limitada a 1000 caracteres.

## Riscos
- Entre esta spec e a 011, a confirmação legada ainda pode sobrescrever um atalho simultâneo — intervalo curto; a spec 011 fecha a lacuna.
- O descarte de itens não encontrados continua silencioso — comportamento atual, a rever na Etapa 7.
