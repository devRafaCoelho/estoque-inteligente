# 007 — Tasks: Módulo de catálogo

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e `pnpm dev`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-086, EI-090 |
| CA-02 | EI-088, EI-092 |
| CA-03 | EI-088, EI-092, EI-093 |
| CA-04 | EI-087, EI-088 |
| CA-05 | EI-086, EI-088, EI-092 |
| CA-06 | EI-091, EI-092 |
| CA-07 | EI-086, EI-091, EI-092 |
| CA-08 | EI-091, EI-092 |
| CA-09 | EI-086, EI-091, EI-092 |
| CA-10 | EI-086, EI-091, EI-092 |
| CA-11 | EI-091, EI-092 |
| CA-12 | EI-093 |
| CA-13 | EI-089 |
| CA-14 | EI-089 |
| CA-15 | EI-091, EI-092 |
| CA-16 | EI-086, EI-090, EI-092, EI-093, EI-095 |
| CA-17 | EI-087, EI-088, EI-092 |
| CA-18 | EI-094, EI-095 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-086-catalog-foundation` | EI-086, EI-087, EI-088, EI-089 | [#43](https://github.com/devRafaCoelho/estoque-inteligente/pull/43) |
| `feat/ei-090-reference-routes` | EI-090 | [#44](https://github.com/devRafaCoelho/estoque-inteligente/pull/44) |
| `feat/ei-091-product-routes` | EI-091, EI-092 | [#45](https://github.com/devRafaCoelho/estoque-inteligente/pull/45) |
| `feat/ei-093-product-aliases` | EI-093, EI-094 | [#46](https://github.com/devRafaCoelho/estoque-inteligente/pull/46) |
| `docs/ei-095-close-catalog` | EI-095 | [#47](https://github.com/devRafaCoelho/estoque-inteligente/pull/47) |

---

## Fundação

- [x] **EI-086. Definir os contratos de catálogo**
  - **Atende:** CA-01, CA-05, CA-07, CA-09, CA-10, CA-16 (RF-01, RF-04, RNF-02, RF-06, RN-03, RN-07, RF-07, RN-08, RF-08, RF-13, RN-01)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** Produtos e referências não têm schemas compartilhados.
  - **Onde:** `packages/contracts/src/product.ts` e `reference.ts` (novos); `index.ts` (alterar).
  - **Fix:** Criar os schemas do design com os limites e padrões do Joi, aceitando os corpos enviados pelo web.
  - **Precedente:** `legacy/api/src/schemas/productSchemas.js`.
  - **Conceito:** —
  - **Aceite:** Todos os contratos existem.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/product.spec.ts` (criar) + cenários:
    1. Dado só o nome quando validado então os padrões são aplicados.
    2. Dado `limit=101` então a consulta é recusada.
  - **Done:** `packages/contracts/src/product.ts` e `reference.ts`.
  - **Resultado:** pass — `product.spec.ts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** Os números ganharam teto igual à capacidade das colunas, para um valor exagerado virar 422 em vez de 500.
  - **Aprendizado:** —

- [x] **EI-087. Criar o índice de trigramas dos apelidos**
  - **Atende:** CA-04, CA-17 (RF-03, RNF-01, RNF-03, RNF-05)
  - **Camada:** api
  - **Depende de:** EI-086
  - **Problema:** A busca por apelido não tem índice.
  - **Onde:** `apps/api/prisma/schema.prisma` e `apps/api/prisma/migrations/` (alterar).
  - **Fix:** Adicionar `idx_product_aliases_alias_trgm`, GIN com `gin_trgm_ops`, numa migration aditiva.
  - **Precedente:** `idx_products_name_trgm`.
  - **Conceito:** Índices — `07-banco-de-dados.md` §5
  - **Aceite:** O índice existe após as migrations.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/catalog/product.repository.int.spec.ts` (criar) + cenários:
    1. Dado o banco migrado então o índice GIN dos apelidos existe.
  - **Done:** Migration `add_product_aliases_trgm_index`.
  - **Resultado:** pass — `product.repository.int.spec.ts` confirma o índice; `prisma migrate diff` não aponta divergência. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `idx_product_aliases_alias_trgm` é um índice GIN sobre trigramas, o tipo que atende `ILIKE '%trecho%'` e o operador `<%`. Um índice B-tree comum não serve para trechos no meio do texto.

- [x] **EI-088. Implementar consulta, busca e paginação de produtos**
  - **Atende:** CA-02, CA-03, CA-04, CA-05, CA-17 (RF-02, RN-05, RN-06, RF-05, RN-02, RF-03, RNF-01, RF-04, RNF-02, RNF-03, RNF-05)
  - **Camada:** api
  - **Depende de:** EI-087
  - **Problema:** Faltam a persistência com escopo, a busca tolerante e o cursor.
  - **Onde:** `apps/api/src/shared/pagination/` e `apps/api/src/modules/catalog/` (novos: `product.repository.ts`, `alias.repository.ts`, `stock-status.ts`, `catalog.mapper.ts`, `catalog.errors.ts`).
  - **Fix:** Listar com `$queryRaw` filtrado por `scopeSql`, busca por `ILIKE` escapado e `word_similarity`, e paginação por cursor sobre `(name, id)`.
  - **Precedente:** `legacy/api/src/repositories/ProductRepository.js`.
  - **Conceito:** Paginação, filtros e ordenação — `06-api-rest.md` §6; ORM e N+1 — `07-banco-de-dados.md` §4
  - **Aceite:** Filtros, busca e páginas funcionam com número fixo de consultas.
  - **Validação:** integration
  - **Teste:** `product.repository.int.spec.ts`, `stock-status.spec.ts` e `cursor.spec.ts` (criar) + cenários:
    1. Dado 25 produtos quando pagino de 10 em 10 então não há repetição.
    2. Dado 5 ou 50 produtos então o número de consultas é igual.
  - **Done:** `ProductRepository`, `AliasRepository`, `stockStatus`, mapper, erros e `shared/pagination/cursor.ts`.
  - **Resultado:** pass — `product.repository.int.spec.ts` (8/8), `stock-status.spec.ts` (5/5) e `cursor.spec.ts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `ProductRepository.list` pagina por chave `(name, id)`, que não degrada nem repete itens como `OFFSET`. A consulta é um único `$queryRaw`, porque `quantity <= min_quantity` e `pg_trgm` não cabem bem no ORM, e o teste confirma uma contagem fixa de consultas.

- [x] **EI-089. Expor o serviço público do catálogo**
  - **Atende:** CA-13, CA-14 (RF-11, RF-12)
  - **Camada:** api
  - **Depende de:** EI-088
  - **Problema:** Outros módulos não têm como consultar produtos.
  - **Onde:** `apps/api/src/modules/catalog/catalog-directory.service.ts` e `catalog.module.ts` (novos); `app.module.ts` e `legacy-bridge/compat/` (alterar).
  - **Fix:** Oferecer `findById`, `findManyByIds` e `findSimilar` e assumir a transferência de produtos para a casa.
  - **Precedente:** `account-directory.service.ts`.
  - **Conceito:** —
  - **Aceite:** Candidatos vêm ordenados por semelhança e a implementação transitória sai.
  - **Validação:** integration
  - **Teste:** `apps/api/test/catalog-directory.int.spec.ts` (criar) + cenários:
    1. Dado "sabonette" quando procuro então "Sabonete" vem primeiro.
  - **Done:** `CatalogDirectoryService` exportado por `CatalogModule` e ligado como `HouseholdDataAttacher`; `products.attacher.ts` removido.
  - **Resultado:** pass — `catalog-directory.int.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

## Referências

- [x] **EI-090. Migrar as rotas de referência**
  - **Atende:** CA-01, CA-16 (RF-01, RF-13, RN-01)
  - **Camada:** api
  - **Depende de:** EI-089
  - **Problema:** Categorias, unidades e UFs seguem no legado.
  - **Onde:** `apps/api/src/modules/catalog/reference.*.ts` (novos); `legacy/api/src/routes/`, `CatalogController.js` e `tools/smoke-image.mjs` (alterar).
  - **Fix:** Expor as três rotas públicas e removê-las do legado.
  - **Precedente:** `legacy/api/src/repositories/MetaRepository.js`.
  - **Conceito:** —
  - **Aceite:** Respostas iguais às do legado, sem token.
  - **Validação:** contract
  - **Teste:** `apps/api/test/catalog-reference.int.spec.ts` (criar) + cenários:
    1. Dado o seed quando chamo as rotas sem token então a resposta é igual à do serviço legado.
  - **Done:** Rotas de referência no Nest; rotas e `CatalogController` removidos do legado.
  - **Resultado:** pass — `catalog-reference.int.spec.ts` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** `tools/smoke-image.mjs` passou a conferir o legado por `/api/nf/coverage`. A requisição segurada durante o `SIGTERM` continua em `/api/product-categories`, agora atendida pelo Nest.
  - **Aprendizado:** —

## Produtos

- [x] **EI-091. Implementar as regras de produtos e os colaboradores**
  - **Atende:** CA-06, CA-07, CA-08, CA-09, CA-10, CA-11, CA-15 (RF-05, RF-06, RN-03, RN-07, RN-04, RNF-04, RF-07, RN-08, RF-08, RF-09, RN-09, RN-11)
  - **Camada:** api
  - **Depende de:** EI-090
  - **Problema:** As regras de produtos só existem no legado.
  - **Onde:** `apps/api/src/modules/catalog/product.service.ts`, `catalog.collaborators.ts` e `legacy-bridge/compat/` (novos); `legacy/api/src/embedded.js` (alterar).
  - **Fix:** Portar listagem, detalhe, criação, lote, edição e exclusão. Saldo, limpeza de listas e alertas passam por interfaces.
  - **Precedente:** `legacy/api/src/services/ProductService.js`.
  - **Conceito:** Camadas — `04-arquitetura.md` §3
  - **Aceite:** Regras cobertas e escritas atômicas.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/catalog/product.service.spec.ts` e `apps/api/test/catalog-service.int.spec.ts` (criar) + cenários:
    1. Dado uma falha no saldo inicial então o produto não é criado.
    2. Dado uma falha nos alertas então o lote continua bem-sucedido.
  - **Done:** `ProductService` com listagem, detalhe, criação, lote, edição e exclusão; colaboradores `ProductStock`, `ProductListCleanup` e `StockAlerts` com implementações transitórias em `legacy-bridge/compat/`.
  - **Resultado:** pass — `product.service.spec.ts` (6/6) e `catalog-service.int.spec.ts` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** Os alertas são reavaliados depois do commit, sem bloquear a resposta. Saldo inicial que arredonda para zero não gera movimentação.
  - **Aprendizado:** As camadas aparecem em `products.controller.ts` → `product.service.ts` → `product.repository.ts`. O serviço depende de interfaces para saldo, listas e alertas, o que permite testar as regras com dublês e trocar os colaboradores transitórios nas próximas etapas.

- [x] **EI-092. Migrar as rotas de produtos**
  - **Atende:** CA-02, CA-03, CA-05, CA-06, CA-07, CA-08, CA-09, CA-10, CA-11, CA-15, CA-16, CA-17 (RF-02, RN-05, RN-06, RF-05, RN-02, RF-04, RNF-02, RF-06, RN-03, RN-07, RN-04, RNF-04, RF-07, RN-08, RF-08, RF-09, RN-09, RN-11, RF-13, RN-01, RNF-03, RNF-05)
  - **Camada:** api
  - **Depende de:** EI-091
  - **Problema:** As seis rotas de produtos seguem no legado.
  - **Onde:** `apps/api/src/modules/catalog/products.controller.ts` (novo); `legacy/api/src/routes/productRoutes.js` (alterar).
  - **Fix:** Expor as rotas com `@Scoped()` e removê-las do legado, mantendo `consume` e `mark-out`.
  - **Precedente:** `household.controller.ts`.
  - **Conceito:** Autorização por objeto — `06-api-rest.md` §8
  - **Aceite:** Rotas no Nest e fluxo legado intacto.
  - **Validação:** contract
  - **Teste:** `apps/api/test/catalog-products.int.spec.ts` (criar) e `pnpm test:e2e` + cenários:
    1. Dado dois cadastros simultâneos do mesmo nome então um recebe `409`.
    2. Dado `consume` então a resposta vem do legado.
  - **Done:** Seis rotas de produtos no Nest, com `@Scoped()`; o legado mantém `consume` e `mark-out`.
  - **Resultado:** pass — `catalog-products.int.spec.ts` (10/10) e `pnpm test:e2e` (131 testes e 25 verificações). Gate: `pnpm verify` passou.
  - **Achados:** Os 21 produtos e as 29 movimentações de produção passaram pelo contrato sem falhas. O `ProductService` legado foi mantido para os testes de paridade.
  - **Aprendizado:** A autorização por objeto acontece no repositório: `@Scoped()` resolve o `HouseholdScope` e toda consulta o aplica. Um produto de outra casa responde `404`, sem revelar que existe.

## Apelidos e validação

- [x] **EI-093. Expor os apelidos de produtos**
  - **Atende:** CA-03, CA-12, CA-16 (RF-02, RF-05, RN-02, RF-10, RN-10, RF-13, RN-01)
  - **Camada:** api
  - **Depende de:** EI-092
  - **Problema:** A tabela de apelidos não tem uso.
  - **Onde:** `apps/api/src/modules/catalog/alias.service.ts` e `aliases.controller.ts` (novos).
  - **Fix:** Listar, adicionar e remover apelidos únicos no escopo.
  - **Precedente:** `products.controller.ts`.
  - **Conceito:** Recursos e status — `06-api-rest.md` §2, §4
  - **Aceite:** Apelidos respeitam escopo e unicidade.
  - **Validação:** contract
  - **Teste:** `apps/api/src/modules/catalog/alias.service.spec.ts` e `apps/api/test/catalog-aliases.int.spec.ts` (criar) + cenários:
    1. Dado um apelido em uso quando adicionado a outro produto então recebe `409`.
  - **Done:** Rotas para listar, adicionar e remover apelidos em `/api/products/:id/aliases`, com unicidade no escopo sob o mesmo lock dos nomes.
  - **Resultado:** pass — `alias.service.spec.ts` (6/6) e `catalog-aliases.int.spec.ts` (6/6). Gate: `pnpm verify` passou.
  - **Achados:** A restrição `(user_id, alias)` pode barrar um apelido que a pessoa deixou numa casa anterior; esse caso responde `409`.
  - **Aprendizado:** Os apelidos são um sub-recurso de `/api/products/:id/aliases`, porque só existem ligados a um produto. Os status seguem o contrato: `201` na criação, `409` no conflito, `404` fora do escopo e `422` para entrada inválida.

- [x] **EI-094. Validar o fluxo de produtos no web local**
  - **Atende:** CA-18 (RN-01)
  - **Camada:** api
  - **Depende de:** EI-093
  - **Problema:** Falta provar que o web legado funciona sem mudanças.
  - **Onde:** Web em `localhost:5173` com `pnpm dev`.
  - **Fix:** Percorrer cadastro manual, filtros, edição, baixa e exclusão.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Tudo funciona sem alterações em `apps/web`.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador:
    1. Dado o web local quando percorro o fluxo de produtos então cada passo funciona.
  - **Done:** Fluxo de produtos percorrido no web local, sem alterações em `apps/web`.
  - **Resultado:** pass — No navegador: cadastro manual de dois produtos, filtros por situação e categoria, edição, baixa, marcar como acabou e exclusão funcionaram; painel, alertas, lista de compras e baixa abriram normalmente. Gate: `pnpm verify` passou.
  - **Achados:** O alerta do produto zerado foi gerado após o lote. Alertas antigos de um produto excluído continuam visíveis, como no legado.
  - **Aprendizado:** —

## Fechamento

- [x] **EI-095. Documentar o catálogo e fechar a Etapa 3**
  - **Atende:** CA-16, CA-18 (RF-13, RN-01)
  - **Camada:** api
  - **Depende de:** EI-094
  - **Problema:** A documentação precisa refletir o fim da etapa.
  - **Onde:** `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/06-aprendizado.md`, `docs/specs/README.md`, `AGENTS.md`, `apps/api/README.md` e `spec.md` (alterar).
  - **Fix:** Atualizar a documentação, marcar a spec como concluída e registrar a etapa.
  - **Precedente:** EI-085.
  - **Conceito:** —
  - **Aceite:** Docs atualizados.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos:
    1. Dado os documentos então citam o módulo `catalog` e o fim da Etapa 3.
  - **Done:** Documentação atualizada, spec 007 concluída e Etapa 3 registrada como encerrada.
  - **Resultado:** pass — `docs/00-status-atual.md`, `docs/02-arquitetura.md` e `apps/api/README.md` citam o módulo `catalog`; `docs/00-status-atual.md`, `docs/05-roadmap.md` e `docs/06-aprendizado.md` registram o fim da Etapa 3. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Referências num PR próprio** — são independentes e públicas.
2. **Todas as rotas de produtos num único PR** — o lock de nomes só protege se nenhuma criação continuar no legado.
3. **Conferência dos dados de produção antes da troca** — como na EI-062, os produtos existentes passam pelo mapper e pelo contrato.

## Fora de escopo
- `consume` e `mark-out` — Etapa 4.
- Telas para apelidos, busca e paginação — Etapa 7.

## Follow-ups
- [x] **Substituir `ProductStock` transitório** — Etapa 4 (origem EI-091). Feito na EI-105.
- [>] **Substituir `ProductListCleanup` transitório** — Etapa 5 (origem EI-091).
- [>] **Substituir `StockAlerts` transitório** — Etapa 6 (origem EI-091).
- [>] **Encerrar a exceção de saldo do ADR-0023** — Etapa 7 (origem EI-091).
