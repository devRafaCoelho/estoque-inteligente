# 012 — Outbox de eventos

**Status:** concluída
**Contexto (módulo):** plataforma
**Etapa:** [5](../../05-roadmap.md#etapa-5--eventos-e-leitura-lista-financeiro-painel)
**ADRs relacionados:** [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0010](../../adr/0010-eventos-de-dominio-com-outbox.md), [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md), [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md), [ADR-0026](../../adr/0026-atalhos-de-baixa-durante-a-migracao.md), [ADR-0028](../../adr/0028-entrega-do-outbox-e-campo-purchase.md)

## Problema
Ao confirmar uma entrada, o módulo de estoque grava o gasto diretamente, e os alertas são disparados em memória depois do commit. Cada novo efeito exigiria mexer no estoque, e uma queda do processo logo após o commit perde o disparo dos alertas.

## Objetivo
O estoque apenas anuncia o que aconteceu. Gasto e alertas passam a reagir a esse anúncio, sem perda nem duplicidade, e novos interessados podem ser ligados sem alterar o estoque.

## Requisitos funcionais
- **RF-01** — Confirmar uma entrada publica `IntakeConfirmed`, e confirmar uma baixa publica `StockOutConfirmed`.
- **RF-02** — Os atalhos de baixa publicam `StockOutConfirmed` quando alteram o saldo.
- **RF-03** — Um worker dentro da API entrega cada evento aos consumidores interessados.
- **RF-04** — O gasto de uma entrada com preço é criado por um consumidor de `IntakeConfirmed`.
- **RF-05** — Os alertas de estoque são reavaliados por um consumidor dos dois eventos.
- **RF-06** — Entregas que falham são tentadas de novo.
- **RF-07** — Eventos já entregues são apagados depois de um prazo.

## Regras de negócio
- **RN-01** — O evento é gravado na mesma transação da alteração de estoque. Uma operação recusada ou desfeita não publica nada.
- **RN-02** — Repetir uma confirmação com a mesma `Idempotency-Key` não publica outro evento.
- **RN-03** — Cada consumidor aplica o efeito de um evento uma única vez. A falha de um consumidor não impede nem repete os demais.
- **RN-04** — A falha de um consumidor não altera a resposta da confirmação.
- **RN-05** — A resposta da confirmação de entrada mantém `purchase`, com o mesmo id e os mesmos valores do gasto criado depois ([ADR-0028](../../adr/0028-entrega-do-outbox-e-campo-purchase.md)).
- **RN-06** — Depois de 8 tentativas sem sucesso, o evento deixa de ser entregue e fica guardado para análise.
- **RN-07** — Excluir uma conta apaga os eventos já entregues dela. Os pendentes ainda são entregues, para não perder efeitos de uma casa.

## Requisitos não funcionais
- **RNF-01** — Em condições normais, o efeito aparece em até 5 segundos depois da confirmação.
- **RNF-02** — Eventos pendentes são entregues quando a API volta, mesmo que o processo tenha caído no meio de uma entrega.
- **RNF-03** — Dois workers simultâneos não duplicam efeitos.
- **RNF-04** — Sem eventos pendentes, o worker não faz consultas periódicas ao banco.
- **RNF-05** — Os logs do outbox trazem ids, tipo e tentativas, nunca o conteúdo do evento.
- **RNF-06** — `inventory` não importa `finance` nem `shopping`, e o lint de arquitetura garante isso.

## Critérios de aceite
- **CA-01** (RF-01, RN-01) — **Dado** um rascunho de entrada e um de baixa **quando** confirmo cada um **então** existe um evento do tipo correspondente. Uma confirmação recusada não deixa evento.
- **CA-02** (RF-02) — **Dado** um produto com saldo **quando** uso `consume` ou `mark-out` **então** há um `StockOutConfirmed` sem id de baixa. Marcar como acabado um produto já zerado não publica.
- **CA-03** (RN-02) — **Dado** uma confirmação com a chave K **quando** repito com K **então** continua existindo um único evento.
- **CA-04** (RF-03, RF-04, RN-05) — **Dado** uma entrada com um item de 2 × R$ 4,50 **quando** confirmo **então** a resposta traz `purchase.totalAmount` 9 e, depois da entrega, existe um gasto com o mesmo id e total.
- **CA-05** (RF-05, RN-04) — **Dado** uma baixa que zera um produto **quando** o evento é entregue **então** o alerta existe. Se a reavaliação falhar, a resposta continua `200`.
- **CA-06** (RN-03, RF-06) — **Dado** dois consumidores, um deles falhando **quando** o evento é entregue e depois retentado **então** o que funcionou aplicou o efeito uma vez e o outro aplica na nova tentativa.
- **CA-07** (RN-06) — **Dado** um consumidor que sempre falha **quando** a oitava tentativa falha **então** o evento fica marcado como falho e não é mais entregue.
- **CA-08** (RNF-02) — **Dado** um evento gravado sem worker, ou abandonado no meio da entrega **quando** um worker inicia **então** o efeito é aplicado uma vez.
- **CA-09** (RNF-03) — **Dado** vários eventos pendentes **quando** dois workers rodam em paralelo **então** cada efeito acontece uma vez.
- **CA-10** (RNF-01, RNF-04) — **Dado** o worker automático ligado **quando** um evento é confirmado **então** ele é entregue sem chamada manual. Sem pendências, nenhuma verificação fica agendada.
- **CA-11** (RF-07, RN-07) — **Dado** eventos entregues há mais de 30 dias **quando** o worker faz a limpeza **então** eles são apagados. Excluir a conta apaga os entregues dela e mantém os pendentes.
- **CA-12** (RNF-05) — **Dado** um evento com nome de produto reconhecível **quando** a entrega falha **então** o log traz o id do evento e não traz o nome.
- **CA-13** (RNF-06) — **Dado** um import de `finance` ou `shopping` dentro de `inventory` **quando** o lint de arquitetura roda **então** ele falha.

## Fora de escopo
- Módulos `finance` e `shopping` — specs 013 e 014. Até a 013, o gasto é criado por um consumidor transitório.
- Alertas disparados pelo cadastro de produtos — Etapa 6.
- Fila externa e reprocessamento manual por endpoint — sem necessidade no volume atual.
- Métricas do outbox — Etapa 8.

## Perguntas em aberto
- —
