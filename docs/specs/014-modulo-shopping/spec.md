# 014 — Módulo da lista de compras

**Status:** concluída
**Contexto (módulo):** lista
**Etapa:** [5](../../05-roadmap.md#etapa-5--eventos-e-leitura-lista-financeiro-painel)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0010](../../adr/0010-eventos-de-dominio-com-outbox.md), [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md), [ADR-0029](../../adr/0029-consultas-de-leitura-entre-contextos.md)

## Problema
A lista de compras não acompanha o estoque: depois de registrar uma compra, os itens comprados continuam nela. As regras de sugestão estão fixas num serviço legado, e duas inclusões simultâneas podem duplicar itens.

## Objetivo
A lista passa para a API nova com as mesmas funções, se atualiza sozinha depois de entradas e baixas e ganha regras de sugestão que podem ser acrescentadas sem reescrever o serviço.

## Requisitos funcionais
- **RF-01** — O sistema mostra a lista ativa, criando-a no primeiro acesso, com contagens e estimativa de gasto.
- **RF-02** — O sistema mostra a prévia das sugestões e as aplica quando pedido.
- **RF-03** — A pessoa adiciona itens por texto livre ou campos, edita, remove e limpa a lista.
- **RF-04** — A pessoa escolhe o modo de exibição `list` ou `paper`.
- **RF-05** — A pessoa cria, lista e revoga links públicos. Quem tem o link vê a lista e marca itens.
- **RF-06** — Uma entrada confirmada retira da lista os itens comprados.
- **RF-07** — Uma baixa atualiza as sugestões dos produtos afetados.
- **RF-08** — Excluir um produto retira seus itens, e criar uma casa leva a lista individual para ela.
- **RF-09** — O assistente legado consulta a lista e a prévia pelo módulo novo.
- **RF-10** — As rotas têm contratos, aparecem no OpenAPI e saem do legado.

## Regras de negócio
- **RN-01** — Rotas, campos, status e mensagens são os do legado, salvo as diferenças registradas no design.
- **RN-02** — Há uma lista ativa por conta individual ou casa.
- **RN-03** — Produto zerado gera sugestão de pelo menos o mínimo; produto baixo, do que falta para o mínimo. Nos dois casos, no mínimo 1 e com prioridade alta.
- **RN-04** — Gerar substitui as sugestões pendentes e preserva itens manuais e marcados. Não se sugere o que já está na lista.
- **RN-05** — Itens pendentes com mesmo nome e unidade são somados, ficando a maior prioridade.
- **RN-06** — Um item só pode apontar para um produto do próprio escopo.
- **RN-07** — Só quem criou a lista ou o dono da casa compartilha. O link vale 7 dias, e só quem o criou o revoga.
- **RN-08** — A visão pública omite ids internos e detalhes de preço, e só permite marcar ou desmarcar.
- **RN-09** — Na entrada, saem os itens ligados ao produto comprado ou com o mesmo nome, desde que criados até a confirmação.
- **RN-10** — Na baixa, sugestões pendentes dos produtos afetados são recalculadas pelo saldo atual. Sugestões novas só entram sozinhas se a lista já tiver sido gerada por regras.
- **RN-11** — Nenhuma operação da lista altera o estoque.

## Requisitos não funcionais
- **RNF-01** — O banco guarda apenas o hash SHA-256 de um token aleatório de 256 bits, e o token não aparece nos logs.
- **RNF-02** — Escritas simultâneas na mesma lista não duplicam itens nem perdem quantidades.
- **RNF-03** — Itens são gravados em lote e produtos são lidos numa única consulta.
- **RNF-04** — A leitura de texto acontece fora da transação. Com IA, respeita a cota diária e, sem cota, usa as regras simples.

## Critérios de aceite
- **CA-01** (RF-01, RN-02) — **Dado** uma conta nova **quando** abro a lista duas vezes em paralelo **então** recebo a mesma lista vazia.
- **CA-02** (RF-02, RN-03, RN-04) — **Dado** um produto zerado, um baixo e um item manual **quando** vejo a prévia e gero **então** a prévia não grava e a lista fica com as duas sugestões e o item manual.
- **CA-03** (RF-03, RN-05) — **Dado** "2kg arroz" **quando** adiciono duas vezes **então** há um item de 4 kg. Editar, remover e limpar funcionam.
- **CA-04** (RN-06) — **Dado** um produto de outra conta **quando** o vinculo a um item **então** recebo `404`.
- **CA-05** (RF-04) — **Dado** o modo padrão `paper` **quando** escolho `list` **então** a próxima leitura devolve `list`.
- **CA-06** (RF-01) — **Dado** itens com e sem preço **quando** leio a lista **então** a estimativa soma os pendentes com preço e indica que é parcial.
- **CA-07** (RF-05, RN-07) — **Dado** um link criado **quando** o revogo **então** o acesso público passa a `404`. Outra pessoa não revoga, e um membro comum não compartilha a lista do dono.
- **CA-08** (RN-08, RN-11) — **Dado** um link válido **quando** alguém sem login marca um item **então** só `checked` muda, a resposta não traz ids internos e o estoque fica igual.
- **CA-09** (RNF-01) — **Dado** um link usado **quando** inspeciono banco e logs **então** o token não aparece.
- **CA-10** (RF-06, RN-09) — **Dado** "Arroz" e "Feijão" na lista **quando** confirmo a entrada de arroz **então** só "Feijão" permanece. Um item criado depois da confirmação fica.
- **CA-11** (RF-07, RN-10) — **Dado** uma lista gerada por regras **quando** uma baixa zera um produto **então** ele entra na lista. Numa lista nunca gerada, nada é acrescentado.
- **CA-12** (RF-08) — **Dado** um item ligado a um produto **quando** excluo o produto **então** o item some. Ao criar a casa, a lista vai junto.
- **CA-13** (RNF-02, RNF-03) — **Dado** inclusões simultâneas do mesmo item **quando** terminam **então** há um item com a soma.
- **CA-14** (RNF-04) — **Dado** a cota de IA esgotada **quando** adiciono por texto **então** o item é lido pelas regras simples.
- **CA-15** (RF-09) — **Dado** um produto zerado **quando** peço sugestões ao assistente **então** ele propõe o item.
- **CA-16** (RF-10, RN-01) — **Dado** as treze rotas **quando** chamadas no processo único **então** vêm do Nest, obedecem ao contrato e não existem no legado.
- **CA-17** (RN-01) — **Dado** o web legado sem alterações **quando** gero, edito e compartilho a lista **então** tudo funciona como antes.

## Fora de escopo
- Sugestões por IA ou por tempo de recompra — o legado desativou a recompra na lista de propósito.
- Várias listas, conclusão e arquivamento — não existem hoje.
- Persistir a marcação de itens na tela principal do web — Etapa 7.

## Perguntas em aberto
- —
