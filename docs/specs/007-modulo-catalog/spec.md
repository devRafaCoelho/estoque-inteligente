# 007 — Módulo de catálogo

**Status:** em execução
**Contexto (módulo):** catálogo
**Etapa:** [3](../../05-roadmap.md#etapa-3--módulos-em-camadas-conta-casa-catálogo)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0008](../../adr/0008-postgres-neon-prisma-migrations.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md), [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md), [ADR-0023](../../adr/0023-saldo-no-cadastro-de-produto-durante-a-migracao.md)

## Problema
Produtos e tabelas de referência ainda são servidos pelo legado. A busca só encontra o trecho exato do nome, a listagem não tem paginação e a tabela de apelidos existe sem nenhum uso, embora o casamento de itens da Etapa 4 vá precisar dela.

## Objetivo
O módulo `catalog` atende produtos, apelidos, categorias, unidades e UFs. O web legado continua igual, e os próximos clientes e módulos ganham busca tolerante a erros, paginação e apelidos.

## Requisitos funcionais
- **RF-01** — Qualquer pessoa, mesmo sem login, pode listar categorias, unidades e UFs.
- **RF-02** — O sistema lista os produtos do escopo, com filtros por categoria, situação do estoque, texto e ativo.
- **RF-03** — A busca por texto encontra produtos pelo nome ou por um apelido, aceitando trechos e pequenos erros de digitação.
- **RF-04** — A listagem aceita paginação por cursor quando o cliente pede.
- **RF-05** — O sistema mostra o detalhe de um produto com as movimentações recentes.
- **RF-06** — O sistema cadastra um produto.
- **RF-07** — O sistema cadastra até 50 produtos de uma vez, informando o resultado de cada um.
- **RF-08** — O sistema edita os dados de um produto.
- **RF-09** — O sistema exclui um produto.
- **RF-10** — O sistema permite listar, adicionar e remover apelidos de um produto.
- **RF-11** — Outros módulos podem consultar produtos e procurar candidatos parecidos com um texto por um serviço público.
- **RF-12** — O catálogo assume a transferência dos produtos individuais quando uma casa é criada.
- **RF-13** — Toda rota do módulo tem contratos, aparece no OpenAPI e, quando existia no legado, sai de lá.

## Regras de negócio
- **RN-01** — Rotas, campos, status e mensagens de erro de negócio são os mesmos do legado, salvo as diferenças registradas no design.
- **RN-02** — Todo acesso a produtos e apelidos respeita o `HouseholdScope`. Um produto fora do escopo é tratado como inexistente.
- **RN-03** — Categoria e unidade pertencem aos catálogos fixos.
- **RN-04** — Não há dois produtos não excluídos com o mesmo nome no mesmo escopo, sem diferenciar maiúsculas.
- **RN-05** — A situação do estoque é `out` com saldo zero, `low` com saldo até o mínimo e `ok` acima dele. Sem filtro, só produtos ativos são listados.
- **RN-06** — Sem `limit` e sem `cursor`, a listagem devolve todos os produtos, como hoje.
- **RN-07** — O saldo informado no cadastro e na edição segue a exceção temporária do [ADR-0023](../../adr/0023-saldo-no-cadastro-de-produto-durante-a-migracao.md). Saldo inicial maior que zero gera uma movimentação de entrada na mesma operação.
- **RN-08** — No lote, um item recusado não impede os demais.
- **RN-09** — Excluir um produto preserva o histórico e o retira das listas de compras.
- **RN-10** — Um apelido identifica um único produto no escopo e não pode repetir o nome de outro produto. Apelidos de produtos excluídos deixam de valer.
- **RN-11** — Depois de um lote com itens criados ou de uma exclusão, os alertas de estoque são reavaliados, sem afetar a resposta em caso de falha.

## Requisitos não funcionais
- **RNF-01** — A busca e a paginação usam parâmetros vinculados; `%` e `_` digitados são tratados como texto.
- **RNF-02** — `limit` vai de 1 a 100. Percorrer todas as páginas sem alterações concorrentes não repete nem pula produtos.
- **RNF-03** — Listar produtos faz um número fixo de consultas, independente da quantidade de itens.
- **RNF-04** — Cadastros simultâneos com o mesmo nome no mesmo escopo criam um único produto.
- **RNF-05** — Mudanças de schema são aditivas e compatíveis com o legado.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** o banco com o seed **quando** chamo sem token as três rotas de referência **então** recebo os itens ativos na mesma ordem e formato do legado.
- **CA-02** (RF-02, RN-05, RN-06) — **Dado** produtos em situações variadas **quando** filtro por categoria, situação ou ativo **então** recebo os mesmos produtos e a mesma ordem que o legado devolvia.
- **CA-03** (RF-02, RF-05, RN-02) — **Dado** um produto de outra casa **quando** tento vê-lo, editá-lo, excluí-lo ou mexer nos apelidos **então** recebo `404`, e ele não aparece na minha listagem.
- **CA-04** (RF-03, RNF-01) — **Dado** o produto "Sabonete" com apelido "barra de banho" **quando** busco "sabo", "sabonette" ou "banho" **então** ele aparece. Buscar "%" não devolve todos os produtos.
- **CA-05** (RF-04, RNF-02) — **Dado** 25 produtos **quando** peço `limit=10` e sigo `nextCursor` **então** recebo três páginas sem repetição e a última com `nextCursor: null`. Cursor inválido ou `limit=101` resulta em `422`.
- **CA-06** (RF-05) — **Dado** um produto com movimentações **quando** abro o detalhe **então** recebo os campos do legado e até 50 movimentações, da mais recente para a mais antiga.
- **CA-07** (RF-06, RN-03, RN-07) — **Dado** um produto novo com quantidade 5 **quando** o cadastro **então** recebo `201` e existe uma movimentação de entrada de 0 para 5. Categoria desconhecida resulta em `422`.
- **CA-08** (RF-06, RN-04, RNF-04) — **Dado** dois cadastros simultâneos de "Arroz" e "arroz" **quando** chegam **então** um recebe `201` e o outro `409`.
- **CA-09** (RF-07, RN-08) — **Dado** um lote com um item novo e um repetido **quando** envio **então** recebo `201` com um criado e um erro. Se nenhum for criado, recebo `400`.
- **CA-10** (RF-08, RN-07) — **Dado** um produto **quando** altero o mínimo **então** recebo o detalhe atualizado. Corpo vazio resulta em `422`.
- **CA-11** (RF-09, RN-09) — **Dado** um produto presente na lista de compras **quando** o excluo **então** ele some da listagem e da lista, e as movimentações continuam no banco.
- **CA-12** (RF-10, RN-10) — **Dado** dois produtos **quando** adiciono um apelido ao primeiro **então** ele aparece na lista de apelidos. Usar o mesmo apelido no segundo resulta em `409`. Depois de removido, fica livre.
- **CA-13** (RF-11) — **Dado** outro módulo **quando** procura "sabonette" **então** recebe os candidatos do escopo ordenados por semelhança.
- **CA-14** (RF-12) — **Dado** produtos individuais **quando** a pessoa cria uma casa **então** eles passam para a casa pelo serviço do catálogo.
- **CA-15** (RN-11) — **Dado** um lote com um produto zerado **quando** é criado **então** o alerta de estoque é gerado. Se a reavaliação falhar, a resposta continua `201`.
- **CA-16** (RF-13, RN-01) — **Dado** as rotas do módulo **quando** chamadas no processo único **então** vêm do Nest e obedecem ao contrato. `consume` e `mark-out` continuam vindo do legado.
- **CA-17** (RNF-03, RNF-05) — **Dado** o banco migrado **quando** listo 5 ou 50 produtos **então** o número de consultas é o mesmo, e `pnpm test:e2e` passa sem mudar as verificações do teste de fluxo.
- **CA-18** (RN-01) — **Dado** o web legado sem alterações **quando** cadastro produtos manualmente, filtro, edito, dou baixa e excluo **então** tudo funciona como antes.

## Fora de escopo
- `POST /api/products/:id/consume` e `/mark-out` — são baixas e ficam no legado até a Etapa 4.
- Correção do lost update, auditoria de saldo e estimativa de consumo — Etapa 4.
- Usar apelidos no casamento de itens — o `ProductMatcher` da Etapa 4 consumirá o serviço público; o casamento legado não muda.
- Telas para apelidos, busca e paginação — Etapa 7.
- Administração das tabelas de referência — são catálogos fixos mantidos pelo seed.

## Perguntas em aberto
- —
