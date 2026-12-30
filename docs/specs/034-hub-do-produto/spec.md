# 034 — Hub do produto

**Status:** concluída
**Contexto (módulo):** catálogo | estoque
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md), [ADR-0036](../../adr/0036-offline-parcial-no-cliente.md), [ADR-0038](../../adr/0038-navegacao-centrada-no-produto-e-na-nota.md)

## Problema
Para usar um item a pessoa pode ir à página de Baixa ou ao detalhe do produto. Para repor, vai à Entrada. O detalhe já tem baixa, mas ainda parece ficha de cadastro: ações em linha, histórico em lista simples e pouco destaque para a quantidade.

## Objetivo
Abrir um produto e, na mesma tela, ver quanto tem, registrar o que usou e repor. Entrada e baixa do dia a dia passam por essa página.

## Requisitos funcionais
- **RF-01** — A página do produto destaca nome, quantidade, unidade e estado (ok, baixo, zerado).
- **RF-02** — Ações principais: Usei, Acabou e Comprei mais. Editar e excluir ficam secundárias.
- **RF-03** — Usei abre a quantidade (sugestão quando houver) e segue para o preview da baixa.
- **RF-04** — Acabou monta a baixa do saldo atual e segue para o preview.
- **RF-05** — Comprei mais inicia uma entrada daquele produto (quantidade e preço opcional) e segue para o preview da entrada.
- **RF-06** — O histórico de movimentações permanece na página, abaixo das ações.
- **RF-07** — A lista de estoque usa cartões de app; toque abre o hub. Filtro por estado e busca permanecem.
- **RF-08** — Sem conexão, Usei e Acabou seguem o fluxo offline já existente; Comprei mais informa que a entrada precisa de rede.

## Regras de negócio
- **RN-01** — Nenhuma ação do hub altera o saldo antes do preview confirmado.
- **RN-02** — Baixa maior que o estoque continua permitida, com aviso no preview.
- **RN-03** — Comprei mais não cria produto novo; o produto já existe.

## Requisitos não funcionais
- **RNF-01** — Usei, Acabou e Comprei mais são alvos de toque de pelo menos 44 px.

## Critérios de aceite
- **CA-01** (RF-01, RF-02) — **Dado** um produto com saldo **quando** abro `/produtos/:id` **então** vejo a quantidade em destaque e os botões Usei, Acabou e Comprei mais.
- **CA-02** (RF-03, RN-01) — **Dado** o hub **quando** confirmo Usei com uma quantidade **então** chego ao preview da baixa e o saldo só muda depois de confirmar o preview.
- **CA-03** (RF-04, RN-01) — **Dado** um produto com saldo 3 **quando** toco Acabou **então** o preview mostra baixa de 3 e o saldo permanece 3 até eu confirmar.
- **CA-04** (RF-05, RN-01, RN-03) — **Dado** o hub **quando** concluo Comprei mais **então** chego ao preview da entrada daquele produto, sem criar outro cadastro.
- **CA-05** (RF-06) — **Dado** um produto com movimentações **quando** abro o hub **então** o histórico aparece abaixo das ações.
- **CA-06** (RF-07) — **Dado** a lista de estoque **quando** toco um cartão **então** abro o hub daquele produto.
- **CA-07** (RF-08) — **Dado** o app sem conexão e o produto em cache **quando** uso Usei **então** o fluxo offline de baixa segue até a fila após o preview. **Quando** toco Comprei mais **então** vejo que a entrada precisa de rede.
- **CA-08** (RN-02) — **Dado** saldo 1 **quando** peço Usei de 2 **então** o preview avisa que a baixa passa do estoque.

## Fora de escopo
- Cadastro de produto novo — spec [035](../035-fluxo-de-compra-pela-nota/spec.md).
- Baixa por texto de vários itens — permanece; redesenho visual na spec [036](../036-telas-restantes-no-visual-de-app/spec.md).
- Mudar a API de produtos ou de rascunhos, salvo se a execução mostrar um contrato faltando — aí a spec é reaberta.

## Perguntas em aberto
- —
