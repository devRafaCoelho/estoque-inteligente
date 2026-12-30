# 013 — Módulo financeiro

**Status:** concluída
**Contexto (módulo):** financeiro
**Etapa:** [5](../../05-roadmap.md#etapa-5--eventos-e-leitura-lista-financeiro-painel)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0010](../../adr/0010-eventos-de-dominio-com-outbox.md), [ADR-0028](../../adr/0028-entrega-do-outbox-e-campo-purchase.md), [ADR-0029](../../adr/0029-consultas-de-leitura-entre-contextos.md)

## Problema
O financeiro ainda roda no legado, repete as mesmas agregações em consultas soltas e resolve os membros da casa a cada uma delas. O gasto também continua sendo gravado por uma implementação transitória.

## Objetivo
O financeiro passa para a API nova com as mesmas telas e os mesmos números. Os gastos nascem dos eventos de entrada, e os relatórios vêm de um modelo de leitura próprio.

## Requisitos funcionais
- **RF-01** — O módulo cria o gasto ao receber `IntakeConfirmed`.
- **RF-02** — O resumo mostra o total do mês, a comparação com o mês anterior, a projeção, os gastos por categoria e as compras recentes.
- **RF-03** — O sistema mostra os gastos por categoria de um mês escolhido.
- **RF-04** — O sistema mostra a série mensal de um ano.
- **RF-05** — O sistema gera dicas a partir dos gastos e do consumo dos produtos.
- **RF-06** — O assistente legado consulta o resumo e as dicas pelo módulo novo.
- **RF-07** — As rotas têm contratos, aparecem no OpenAPI e saem do legado.

## Regras de negócio
- **RN-01** — Rotas, campos e cálculos são os mesmos do legado, salvo as diferenças registradas no design.
- **RN-02** — Só itens com preço entram no gasto. Sem nenhum, não há gasto. Cada entrada gera no máximo um gasto.
- **RN-03** — Numa casa, os relatórios somam os gastos de todos os membros atuais.
- **RN-04** — Mês inválido, ou futuro no ano corrente, é trocado pelo mês corrente. A série do ano corrente termina no mês atual.
- **RN-05** — Linhas sem categoria contam como `other`.
- **RN-06** — Os meses são delimitados em UTC, como em produção.

## Requisitos não funcionais
- **RNF-01** — Os totais mensais e por categoria vêm de views do banco.
- **RNF-02** — O número de consultas de cada rota não cresce com a quantidade de compras ou produtos.
- **RNF-03** — Uma conta nunca vê gastos de fora do seu escopo.

## Critérios de aceite
- **CA-01** (RF-01, RN-02) — **Dado** um `IntakeConfirmed` com itens com e sem preço **quando** é entregue duas vezes **então** existe um único gasto, só com os itens com preço. Sem preços, nada é criado.
- **CA-02** (RF-02) — **Dado** R$ 150 neste mês e R$ 100 no anterior **quando** peço o resumo **então** vejo total 150, anterior 100 e variação de 50%.
- **CA-03** (RF-03, RN-05) — **Dado** linhas de duas categorias e uma sem categoria **quando** peço os gastos por categoria **então** vêm do maior para o menor, com a linha sem categoria em `other`.
- **CA-04** (RF-04, RN-04) — **Dado** um ano passado **quando** peço a série **então** recebo 12 meses, com zero nos vazios. No ano corrente, a série para no mês atual.
- **CA-05** (RN-04) — **Dado** `month=13` **quando** peço os gastos por categoria **então** recebo o mês corrente.
- **CA-06** (RF-05) — **Dado** uma categoria com mais de 30% do mês e um produto zerado com preço e consumo **quando** peço as dicas **então** recebo as mesmas dicas que o legado gerava.
- **CA-07** (RN-03, RNF-03) — **Dado** dois membros de uma casa e uma terceira pessoa **quando** um membro pede o resumo **então** vê os gastos da casa e não os da terceira.
- **CA-08** (RNF-01, RN-06) — **Dado** uma compra no último instante de um mês em UTC **quando** consulto as views **então** ela pertence a esse mês.
- **CA-09** (RNF-02) — **Dado** muitas compras e produtos **quando** peço resumo e dicas **então** o número de consultas é o mesmo de uma base pequena.
- **CA-10** (RF-06) — **Dado** um gasto no mês **quando** pergunto ao assistente sobre gastos **então** a resposta traz o total.
- **CA-11** (RF-07, RN-01) — **Dado** as quatro rotas **quando** chamadas no processo único **então** vêm do Nest, obedecem ao contrato e não existem no legado.
- **CA-12** (RN-01) — **Dado** o web legado sem alterações **quando** confirmo uma entrada com preço e abro o financeiro **então** vejo o gasto.

## Fora de escopo
- Editar, excluir ou lançar gastos manualmente — não existe hoje.
- Fuso horário por usuário — exigiria tratar datas sem hora e muda os números atuais.
- Views materializadas — o volume não justifica.

## Perguntas em aberto
- —
