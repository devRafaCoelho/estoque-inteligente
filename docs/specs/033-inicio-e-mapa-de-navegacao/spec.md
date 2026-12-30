# 033 — Início e mapa de navegação

**Status:** concluída
**Contexto (módulo):** painel
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0037](../../adr/0037-shell-de-app-nav-flutuante-e-sidebar.md), [ADR-0038](../../adr/0038-navegacao-centrada-no-produto-e-na-nota.md)

## Problema
A navegação atual espalha o uso: Início, Produtos, Entrada, Lista e Mais no celular; no desktop, Produtos abre Estoque, Entrada, Baixa e Lista. O início lista números e atalhos, e o Scanner de NF no desktop está desligado. Quem chega do mercado não cai direto na leitura da nota.

## Objetivo
Abrir o app e ver o que precisa de atenção, com um caminho óbvio para registrar a compra pela nota. Entrada e Baixa deixam de ser abas.

## Requisitos funcionais
- **RF-01** — No toque, a pílula tem Início, Estoque, Comprar (centro), Lista e Mais.
- **RF-02** — No desktop, a sidebar tem Início, Estoque, Lista, Assistente, Financeiro, Alertas e Conta; Comprar é um botão de ação na sidebar.
- **RF-03** — Mais (toque) reúne Assistente, Financeiro, baixa de vários itens, Alertas e Conta.
- **RF-04** — Comprar abre o fluxo de leitura da nota (spec 035).
- **RF-05** — O início mostra saudação, ação principal de comprar, o que está acabando ou zerado, alertas recentes e um resumo curto do gasto do mês.
- **RF-06** — `/entrada` redireciona para o fluxo de compra; `/baixa` redireciona para a baixa de vários itens, que continua existindo.
- **RF-07** — Atalhos de alerta, produto e assistente que hoje apontam para `/entrada` ou `/baixa` continuam chegando ao fluxo correspondente.

## Regras de negócio
- **RN-01** — Comprar, no início ou na navegação, não grava estoque; só abre o fluxo que termina no preview.
- **RN-02** — Sem conexão, Comprar informa que a leitura da nota precisa de rede; a consulta do estoque em cache continua.

## Requisitos não funcionais
- **RNF-01** — A ação Comprar no início e no centro da pílula é alcançável com o polegar, sem abrir menu.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** o toque autenticado **quando** olho a pílula **então** vejo Início, Estoque, Comprar, Lista e Mais, nessa ordem, e não vejo Entrada nem Baixa.
- **CA-02** (RF-02) — **Dado** o desktop autenticado **quando** olho a sidebar **então** vejo os destinos do RF-02 e um controle Comprar.
- **CA-03** (RF-03) — **Dado** o toque **quando** abro Mais **então** consigo ir a Assistente, Financeiro, baixa de vários itens, Alertas e Conta.
- **CA-04** (RF-04, RN-01) — **Dado** o início **quando** toco em Comprar **então** abro a leitura da nota e nenhum saldo muda.
- **CA-05** (RF-05) — **Dado** produtos abaixo do mínimo **quando** abro o início **então** esses produtos aparecem antes do gasto do mês, e o Scanner/Comprar está habilitado.
- **CA-06** (RF-06) — **Dado** a URL `/entrada` **quando** a abro autenticado **então** sou levado ao fluxo de compra. **Dado** `/baixa` **quando** a abro **então** sou levado à baixa de vários itens.
- **CA-07** (RF-07) — **Dado** um alerta que hoje abre a baixa de um produto **quando** o toco **então** chego à baixa daquele produto.
- **CA-08** (RN-02) — **Dado** o app sem conexão **quando** toco em Comprar **então** vejo o aviso de que a nota precisa de rede e o estoque em cache continua consultável.

## Fora de escopo
- Redesenho interno da leitura da nota — spec [035](../035-fluxo-de-compra-pela-nota/spec.md).
- Hub do produto — spec [034](../034-hub-do-produto/spec.md).
- Mudar contratos da API do painel.

## Perguntas em aberto
- —
