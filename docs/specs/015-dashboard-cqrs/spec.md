# 015 — Painel com consultas dedicadas

**Status:** concluída
**Contexto (módulo):** painel
**Etapa:** [5](../../05-roadmap.md#etapa-5--eventos-e-leitura-lista-financeiro-painel)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0029](../../adr/0029-consultas-de-leitura-entre-contextos.md)

## Problema
Para montar a tela inicial, o legado carrega todos os produtos e os conta na aplicação, misturando essa leitura com a geração de alertas.

## Objetivo
A tela inicial continua igual e passa a ser atendida pela API nova, com consultas feitas para ela. Com isso a Etapa 5 termina.

## Requisitos funcionais
- **RF-01** — O painel mostra o total de produtos ativos e quantos estão em dia, baixos e zerados.
- **RF-02** — O painel lista até quatro produtos críticos.
- **RF-03** — O painel mostra quantos alertas não lidos existem e os cinco mais recentes.
- **RF-04** — Os alertas são reavaliados antes da leitura.
- **RF-05** — A rota tem contrato, aparece no OpenAPI e sai do legado.

## Regras de negócio
- **RN-01** — Rota e campos são os do legado.
- **RN-02** — Zerado é saldo até zero; baixo é saldo até o mínimo.
- **RN-03** — Os críticos vêm do menor saldo para o maior.
- **RN-04** — Os produtos são os do escopo; os alertas são só os da própria pessoa.
- **RN-05** — Uma falha ao reavaliar alertas não impede a resposta.

## Requisitos não funcionais
- **RNF-01** — A consulta do painel não grava e usa um número fixo de comandos SQL.
- **RNF-02** — `dashboard` não importa repositórios nem domínio de outros módulos.

## Critérios de aceite
- **CA-01** (RF-01, RN-02) — **Dado** produtos em dia, baixos, zerados, inativos e excluídos **quando** abro o painel **então** as contagens consideram só os ativos.
- **CA-02** (RF-02, RN-03) — **Dado** seis produtos críticos **quando** abro o painel **então** recebo os quatro de menor saldo.
- **CA-03** (RF-03, RN-04) — **Dado** alertas meus e de outra pessoa **quando** abro o painel **então** vejo só os meus não lidos, no máximo cinco.
- **CA-04** (RN-04) — **Dado** dois membros de uma casa **quando** um abre o painel **então** conta os produtos cadastrados pelo outro.
- **CA-05** (RF-04, RN-05) — **Dado** um produto zerado sem alerta **quando** abro o painel **então** o alerta aparece. Se a reavaliação falhar, recebo `200`.
- **CA-06** (RNF-01, RNF-02) — **Dado** muitos produtos **quando** executo a consulta **então** o número de comandos é o mesmo e nada é gravado.
- **CA-07** (RF-05, RN-01) — **Dado** a rota **quando** chamada no processo único **então** vem do Nest, obedece ao contrato e não existe no legado.
- **CA-08** (RN-01) — **Dado** o web legado sem alterações **quando** entro no app **então** o painel mostra estoque e alertas.

## Fora de escopo
- Novos indicadores — a migração preserva a tela.
- Agendamento do monitor de estoque — Etapa 6.

## Perguntas em aberto
- —
