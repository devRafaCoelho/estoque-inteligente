# 011 — Confirmação idempotente

**Status:** concluída
**Contexto (módulo):** estoque
**Etapa:** [4](../../05-roadmap.md#etapa-4--núcleo-do-estoque-entrada-e-baixa)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0008](../../adr/0008-postgres-neon-prisma-migrations.md), [ADR-0009](../../adr/0009-imagem-do-cupom-nao-e-persistida.md), [ADR-0010](../../adr/0010-eventos-de-dominio-com-outbox.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md), [ADR-0021](../../adr/0021-migrations-na-subida-do-container.md), [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md), [ADR-0027](../../adr/0027-idempotency-key-opcional-durante-a-migracao.md)

## Problema
No legado, duas confirmações simultâneas do mesmo rascunho podem aplicar o estoque duas vezes, e confirmações de rascunhos diferentes sobre o mesmo produto podem se sobrescrever. Quem repete o pedido depois de uma queda de rede recebe um erro, sem saber se a primeira tentativa valeu.

## Objetivo
Confirmar uma entrada ou uma baixa passa a ser seguro: cada rascunho altera o estoque uma única vez, alterações simultâneas são preservadas e o cliente que usa uma chave de idempotência recebe a mesma resposta ao repetir. Com isso, toda a escrita de estoque fica no Nest.

## Requisitos funcionais
- **RF-01** — O sistema confirma uma entrada com os itens revisados, somando as quantidades ao estoque.
- **RF-02** — Na confirmação de uma entrada, itens sem produto são ligados a um produto de mesmo nome ou geram um produto novo.
- **RF-03** — Confirmar uma entrada com preços registra o gasto correspondente e o devolve na resposta.
- **RF-04** — O sistema confirma uma baixa com os itens revisados, subtraindo as quantidades do estoque.
- **RF-05** — As duas confirmações aceitam o header `Idempotency-Key`. Repetir a mesma requisição com a mesma chave devolve a resposta original.
- **RF-06** — Depois de uma confirmação, os alertas de estoque são reavaliados.
- **RF-07** — A coluna que guardava o caminho da foto do cupom é removida do banco.
- **RF-08** — As duas rotas têm contratos, aparecem no OpenAPI e saem do legado.

## Regras de negócio
- **RN-01** — Rotas, campos, status e mensagens de erro de negócio são os mesmos do legado, salvo as diferenças registradas no design.
- **RN-02** — Um rascunho é confirmado no máximo uma vez. Sem a mesma chave, repetir é recusado.
- **RN-03** — A confirmação é tudo ou nada: se um item falhar, nada é gravado.
- **RN-04** — Itens excluídos no preview não alteram o estoque nem geram gasto. É preciso ao menos um item incluído.
- **RN-05** — Na entrada, um produto existente recebe a unidade, a categoria e o preço informados no item e a data da compra. Um produto novo nasce com mínimo 1.
- **RN-06** — Na baixa, valem as regras da [spec 008](../008-dominio-inventory/spec.md): todo item tem produto, e exceder o saldo exige autorização para zerar. A estimativa de consumo é atualizada.
- **RN-07** — A chave vale por pessoa e por 24 horas. Reutilizá-la com outro conteúdo ou em outro rascunho é recusado.
- **RN-08** — Só confirmações bem-sucedidas ficam guardadas. Depois de uma falha, a mesma chave pode ser usada de novo.
- **RN-09** — Sem chave, a confirmação funciona como no legado ([ADR-0027](../../adr/0027-idempotency-key-opcional-durante-a-migracao.md)).
- **RN-10** — Uma falha ao reavaliar alertas não desfaz a confirmação. Repetir uma resposta guardada não reavalia alertas.

## Requisitos não funcionais
- **RNF-01** — Requisições simultâneas com a mesma chave executam a operação uma vez e recebem a mesma resposta.
- **RNF-02** — Confirmações simultâneas de rascunhos diferentes sobre os mesmos produtos resultam no saldo correto, sem deadlock.
- **RNF-03** — A chave tem de 1 a 255 caracteres ASCII visíveis.
- **RNF-04** — Chaves vencidas são apagadas sem processo agendado, e as chaves de uma conta excluída são apagadas junto.
- **RNF-05** — A remoção da coluna acontece num deploy posterior àquele em que o código deixou de usá-la.

## Critérios de aceite
- **CA-01** (RF-01, RN-05) — **Dado** "Arroz" com saldo 2 **quando** confirmo uma entrada de 3 **então** recebo `200`, o saldo é 5, a data da compra é atualizada e há uma movimentação ligada à entrada.
- **CA-02** (RF-02, RNF-02) — **Dado** dois rascunhos da mesma casa com o item novo "Granola" **quando** são confirmados em paralelo **então** existe um único produto "Granola" com a soma das quantidades.
- **CA-03** (RF-03, RN-04) — **Dado** uma entrada com um item de 2 × R$ 4,50, um sem preço e um excluído **quando** confirmo **então** a resposta traz `purchase.totalAmount` 9 e o gasto aparece no financeiro. Sem nenhum preço, `purchase` é `null`.
- **CA-04** (RF-04, RN-06) — **Dado** saldo 5 **quando** confirmo uma baixa de 2 **então** o saldo é 3. Uma baixa de 8 sem autorização resulta em `400`; com autorização, zera o saldo.
- **CA-05** (RN-04, RN-06) — **Dado** todos os itens excluídos ou um item de baixa sem produto **quando** confirmo **então** recebo `400` com a mensagem do legado.
- **CA-06** (RN-03) — **Dado** um rascunho cujo segundo item aponta para um produto inexistente **quando** confirmo **então** recebo `404`, o primeiro item não altera o saldo e o rascunho continua aberto.
- **CA-07** (RN-02, RN-09) — **Dado** um rascunho **quando** chegam duas confirmações simultâneas sem chave **então** uma recebe `200`, a outra `400`, e o estoque muda uma vez.
- **CA-08** (RF-05, RN-10) — **Dado** uma confirmação feita com a chave K **quando** repito a requisição com K **então** recebo o mesmo status e o mesmo corpo, com `Idempotent-Replayed: true`, sem nova movimentação nem nova reavaliação.
- **CA-09** (RF-05, RNF-01) — **Dado** duas requisições simultâneas com a chave K **quando** chegam **então** ambas recebem a mesma resposta `200` e o estoque muda uma vez.
- **CA-10** (RN-07, RNF-03) — **Dado** a chave K usada **quando** a envio com outro conteúdo **então** recebo `422`. Outra pessoa pode usar K de forma independente, e após 24 horas K deixa de valer. Uma chave com 256 caracteres resulta em `422`.
- **CA-11** (RN-08) — **Dado** uma confirmação recusada com a chave K **quando** corrijo e reenvio com K **então** a confirmação é aceita.
- **CA-12** (RNF-02) — **Dado** saldo 10 **quando** duas baixas de 3 e 4 são confirmadas em paralelo **então** o saldo final é 3. Com dois produtos em ordens opostas, ambas terminam.
- **CA-13** (RF-06, RN-10) — **Dado** uma baixa que zera um produto **quando** confirmo **então** o alerta é gerado. Se a reavaliação falhar, a resposta continua `200`.
- **CA-14** (RNF-04) — **Dado** chaves vencidas **quando** uma nova chave é gravada **então** as vencidas são removidas. Excluir a conta apaga as chaves dela.
- **CA-15** (RF-07, RNF-05) — **Dado** o banco migrado **quando** inspeciono `stock_intakes` **então** `media_url` não existe e as entradas antigas continuam legíveis.
- **CA-16** (RF-08, RN-01) — **Dado** as duas rotas **quando** chamadas no processo único **então** vêm do Nest e obedecem ao contrato, inclusive para rascunhos criados pelo legado.
- **CA-17** (RN-01, RN-09) — **Dado** o web legado sem alterações **quando** confirmo uma entrada com preço e uma baixa **então** vejo as mesmas mensagens e o estoque atualizado.

## Fora de escopo
- Exigir a chave e enviá-la pelo web — Etapa 7.
- Outbox e atualização da lista de compras a partir dos eventos — Etapa 5. Hoje a confirmação não mexe na lista.
- Idempotência em outras rotas — só a confirmação tem esse risco relevante.
- Estorno de uma confirmação — não existe hoje.

## Perguntas em aberto
- —
