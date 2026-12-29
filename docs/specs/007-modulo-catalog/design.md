# 007 — Design: Módulo de catálogo

## Estilo arquitetural
**Escolha:** camadas.
**Por quê:** o catálogo é CRUD com busca. As regras fortes de saldo pertencem a `inventory` ([ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md)).
**Por que não algo mais simples:** escopo, unicidade, lote e apelidos precisam de um serviço testável e de uma fachada para outros módulos. **Por que não hexagonal:** não há integração externa duradoura. As interfaces para estoque, lista e alertas existem só para separar responsabilidades entre contextos ([ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md)).

## Estrutura

```
apps/api/src/
├── modules/catalog/
│   ├── catalog.module.ts
│   ├── reference.controller.ts      # categorias, unidades, UFs
│   ├── products.controller.ts
│   ├── aliases.controller.ts
│   ├── reference.service.ts
│   ├── product.service.ts
│   ├── alias.service.ts
│   ├── catalog-directory.service.ts # serviço exportado
│   ├── reference.repository.ts
│   ├── product.repository.ts
│   ├── alias.repository.ts
│   ├── stock-status.ts
│   ├── catalog.collaborators.ts     # interfaces (ADR-0022)
│   ├── catalog.errors.ts
│   └── catalog.mapper.ts
└── shared/pagination/               # codificação do cursor
```

## Modelo de domínio
- **Entidades:** `Product`, `ProductAlias` e as referências `ProductCategoryOption`, `StockUnitOption`, `BrazilianState`.
- **Value objects:** nenhum próprio; usa `HouseholdScope`.
- **Invariantes:** nome único no escopo; apelido único no escopo.
- **Eventos de domínio:** nenhum nesta etapa.

### Colaboradores

| Interface | Operação | Modo | Dono definitivo |
|-----------|----------|------|-----------------|
| `ProductStock` | Saldo inicial com movimentação, correção de saldo, histórico recente | Mesma transação / leitura | `inventory` (Etapa 4) |
| `ProductListCleanup` | Retirar o produto das listas | Mesma transação | `shopping` (Etapa 5) |
| `StockAlerts` | Reavaliar alertas | Após o commit | `notifications` (Etapa 6) |

`catalog-directory.service.ts` oferece `findById`, `findManyByIds` e `findSimilar(scope, text, limit)` e implementa a parte de produtos de `HouseholdDataAttacher`.

## Contratos da API

| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/api/product-categories` | — | `CategoryListResponse` | — | sim |
| GET | `/api/stock-units` | — | `StockUnitListResponse` | — | sim |
| GET | `/api/brazilian-states` | — | `BrazilianStateListResponse` | — | sim |
| GET | `/api/products` | `ProductListQuery` | `ProductListResponse` | 422 | sim |
| POST | `/api/products` | `ProductCreateRequest` | `201 ProductDetailResponse` | 409, 422 | não |
| POST | `/api/products/batch` | `ProductBatchCreateRequest` | `201 ProductBatchResponse` | 400, 422 | não |
| GET | `/api/products/:id` | — | `ProductDetailResponse` | 404 | sim |
| PATCH | `/api/products/:id` | `ProductUpdateRequest` | `ProductDetailResponse` | 404, 422 | sim |
| DELETE | `/api/products/:id` | — | `ProductDeleteResponse` | 404 | não |
| GET | `/api/products/:id/aliases` | — | `ProductAliasListResponse` | 404 | sim |
| POST | `/api/products/:id/aliases` | `ProductAliasCreateRequest` | `201 ProductAliasResponse` | 404, 409, 422 | não |
| DELETE | `/api/products/:id/aliases/:aliasId` | — | `ProductAliasDeleteResponse` | 404 | não |

As rotas de referência são públicas; as demais exigem autenticação. Schemas em `packages/contracts/src/product.ts` e `reference.ts`, com `ProductCategorySchema` e `StockUnitSchema` reutilizáveis nas próximas etapas. Limites e padrões seguem `productSchemas.js`; respostas seguem `productDto.js`.

- **Despachante:** `consume` e `mark-out` têm método e caminho distintos das rotas migradas, então não há colisão.
- **Query string:** `active` aceita `true` e `false` como texto. `page` e `pageSize`, previstos no cliente web mas nunca enviados, continuam ignorados.
- **Números:** `Decimal` do Prisma vira `number` na resposta.

### Busca
Um produto entra no resultado quando o nome ou algum apelido contém o texto (`ILIKE`) ou, para textos com 3 ou mais caracteres, é semelhante por `word_similarity` (`<%`, limiar padrão 0,6). A listagem mantém a ordem alfabética, o que preserva o comportamento atual e simplifica o cursor. A ordenação por semelhança fica em `findSimilar`.

### Paginação
- Ativada por `limit` ou `cursor`. Com `cursor` e sem `limit`, vale 20.
- Ordem `(name, id)` e comparação por tupla `(name, id) > ($name, $id)`, buscando `limit + 1` linhas.
- O cursor é opaco (base64url com nome e id). `nextCursor` só aparece quando a paginação foi pedida.

## Banco
- **Migration:** apenas um índice novo.
- **Índices:**
  - `idx_products_name_trgm` (existente) atende `ILIKE` e semelhança no nome.
  - `idx_product_aliases_alias_trgm` (novo), GIN com `gin_trgm_ops` em `product_aliases.alias`, atende a mesma busca nos apelidos.
  - Não há índice novo para `(name, id)`: os índices de `user_id` e `household_id` já restringem a consulta a um estoque doméstico. Reavaliar com `EXPLAIN ANALYZE` se crescer.
- **SQL direto:** listagem e busca por semelhança em `$queryRaw`, porque o Prisma não expressa `quantity <= min_quantity` com a mesma clareza nem `pg_trgm`.
- **Transações:** criar, editar, excluir e adicionar apelido. No lote, cada item tem a sua.
- **Concorrência:** um `pg_advisory_xact_lock` por escopo serializa a checagem de nomes e apelidos. Não se cria índice único de nome porque o legado ainda insere produtos e pode haver duplicatas antigas.
- **Apelidos:** guardados sem espaços nas pontas e comparados sem diferenciar maiúsculas. A restrição `(user_id, alias)` continua; ao reaproveitar o apelido de um produto excluído, a linha antiga é removida.

## Saída do legado
Saem as rotas migradas e `CatalogController`. `CatalogService` e `MetaRepository` ficam, porque `FinanceService` os usa. `productRoutes`, `ProductService`, `productSchemas`, `productDto` e `ProductRepository` ficam para `consume`, `mark-out` e os demais serviços. `tools/smoke-image.mjs` passa a conferir o legado por outra rota.

## Observabilidade
- **Logs:** `catalog.product_created`, `catalog.batch_created` (contagens), `catalog.product_deleted`, `catalog.alerts_failed`. O texto buscado não é registrado.
- **Métricas:** Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Situação do estoque, cursor, regras do lote e dos apelidos |
| integration | Filtros, escopo, `pg_trgm`, paginação, atomicidade, concorrência e contagem de consultas |
| contract | Cada rota contra o processo único, incluindo a convivência com `consume` e `mark-out` |
| e2e | `apiFlow.test.mjs` sem mudanças |
| browser | Cadastro manual, filtros, edição, baixa e exclusão no web local |

## Conceitos aplicados
- Camadas — `04-arquitetura.md` §3 — organização do módulo.
- Recursos e status — `06-api-rest.md` §2, §4 — apelidos como sub-recurso.
- Paginação, filtros e ordenação — `06-api-rest.md` §6 — cursor opcional.
- Autorização por objeto — `06-api-rest.md` §8 — uso do `HouseholdScope`.
- ORM e N+1 — `07-banco-de-dados.md` §4 — SQL direto onde o Prisma não alcança.
- Índices — `07-banco-de-dados.md` §5 — índice GIN de trigramas.

## Decisões
1. **Paginação opcional.** Paginar por padrão cortaria a lista no web legado, que ignora páginas.
2. **`word_similarity` em vez de `similarity`**, porque compara o termo com o trecho mais parecido de nomes longos.
3. **Sem `unaccent`.** A semelhança por trigramas já cobre parte dos casos com acento e evita outra extensão e índices por expressão.
4. **Lote sem nenhum item criado** responde `400` em RFC 9457, com o motivo do primeiro item em `detail` e cada item em `errors[]`. O campo `errors` do legado tem outro formato e não cabe junto; o web só lê a mensagem nesse caso.
5. **Erros inesperados num item do lote** aparecem como "Erro ao criar produto", sem a mensagem interna.
6. **Sem lista fixa de reserva nas referências.** O seed garante os dados; uma falha do banco vira `500`.
7. **O histórico do detalhe continua filtrado pela pessoa**, como no legado. Mostrar as movimentações de toda a casa fica para `inventory`.
8. **Renomear para um nome existente continua permitido**, como no legado. A regra de unicidade vale na criação.
9. **Id malformado resulta em `404`**, em vez do `500` do legado.
10. **Apelidos expostos por REST** mesmo sem tela, para que o recurso seja utilizável e testável de ponta a ponta.

## Riscos
- Resultados aproximados demais na busca — o web legado não envia `search`; o limiar pode ser ajustado antes da Etapa 7.
- Duplicar no período de transição o SQL de movimentações — coberto por testes de integração e substituído na Etapa 4.
- Cinquenta transações sequenciais num lote — mesmo comportamento do legado, aceitável para o volume.
