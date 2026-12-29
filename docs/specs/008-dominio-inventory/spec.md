# 008 — Domínio do estoque

**Status:** em execução
**Contexto (módulo):** estoque
**Etapa:** [4](../../05-roadmap.md#etapa-4--núcleo-do-estoque-entrada-e-baixa)
**ADRs relacionados:** [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0008](../../adr/0008-postgres-neon-prisma-migrations.md), [ADR-0010](../../adr/0010-eventos-de-dominio-com-outbox.md), [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md), [ADR-0023](../../adr/0023-saldo-no-cadastro-de-produto-durante-a-migracao.md), [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)

## Problema
As regras de entrada, baixa e saldo estão espalhadas pelos serviços legados, misturadas com SQL. Duas alterações simultâneas do mesmo produto podem se sobrescrever, e nada registra quem mudou o saldo fora do fluxo de movimentações. No catálogo, o saldo ainda depende de uma implementação transitória.

## Objetivo
O módulo `inventory` nasce com as regras do estoque isoladas e testáveis sem banco, um mecanismo de saldo seguro contra concorrência e uma auditoria de toda alteração. As specs [009](../009-entrada-texto-foto-nf/spec.md), [010](../010-baixa/spec.md) e [011](../011-confirmacao-idempotente/spec.md) constroem os fluxos sobre essa base. Para quem usa o app, a única mudança visível é o histórico do produto mostrar as movimentações de toda a casa.

## Requisitos funcionais
- **RF-01** — O domínio representa quantidades com unidade e valores em dinheiro com precisão fixa.
- **RF-02** — O domínio representa o ciclo de vida de uma entrada: rascunho, edição, confirmação e cancelamento.
- **RF-03** — O domínio representa o ciclo de vida de uma baixa, com os mesmos estados.
- **RF-04** — O sistema soma e subtrai saldo registrando, na mesma operação, a movimentação com o saldo anterior e o posterior.
- **RF-05** — O sistema estima o consumo de um produto a partir do histórico de saídas e sugere a quantidade usual de uma baixa.
- **RF-06** — Depois de uma saída, o sistema atualiza o consumo semanal médio e o ciclo de consumo guardados no produto.
- **RF-07** — Toda alteração de saldo gera um registro de auditoria com o valor anterior, o novo, o momento, a origem e, quando conhecida, a pessoa responsável.
- **RF-08** — O módulo `inventory` assume o saldo inicial, a correção de saldo e o histórico usados pelo catálogo.
- **RF-09** — Outros módulos podem consultar a estimativa de consumo e a quantidade sugerida por um serviço público.

## Regras de negócio
- **RN-01** — Quantidades têm três casas decimais e nunca são negativas. A quantidade de um item de entrada ou de baixa é maior que zero. Só quantidades da mesma unidade são somadas ou comparadas.
- **RN-02** — Valores em dinheiro são em reais, com duas casas decimais e nunca negativos. O total de um item é arredondado ao centavo mais próximo, com meio centavo para cima.
- **RN-03** — Só um rascunho pode ser editado, confirmado ou cancelado. Uma entrada ou baixa confirmada ou cancelada é imutável.
- **RN-04** — Criar, editar ou cancelar um rascunho não altera o saldo. Confirmar exige ao menos um item não excluído.
- **RN-05** — Na baixa, todo item confirmado aponta para um produto. Uma quantidade maior que o saldo gera aviso no preview e só é aceita se a pessoa autorizar zerar o produto; nesse caso, sai apenas o que havia.
- **RN-06** — A estimativa de consumo segue o cálculo do legado: considera até 24 saídas recentes, descarta intervalos atípicos e só guarda médias no produto a partir de três saídas. Sem base de cálculo, não há quantidade sugerida.
- **RN-07** — O histórico e a estimativa de um produto consideram as movimentações de todos os membros da casa.
- **RN-08** — O saldo informado no cadastro e na edição de produto continua seguindo o [ADR-0023](../../adr/0023-saldo-no-cadastro-de-produto-durante-a-migracao.md).
- **RN-09** — Registros de auditoria não podem ser alterados nem apagados pela aplicação.

## Requisitos não funcionais
- **RNF-01** — O domínio e os casos de uso não dependem de Nest, Prisma, Zod nem de código fora do núcleo do módulo. O lint de arquitetura garante isso.
- **RNF-02** — Alterações simultâneas no mesmo produto produzem o mesmo saldo que as alterações em sequência, e cada movimentação parte do saldo deixado pela anterior.
- **RNF-03** — Operações simultâneas sobre os mesmos produtos em ordens diferentes não entram em deadlock.
- **RNF-04** — A mudança de schema é aditiva e não impede escritas do legado.
- **RNF-05** — Estimar o consumo de vários produtos faz um número fixo de consultas.

## Critérios de aceite
- **CA-01** (RF-01, RN-01) — **Dado** 0,1 kg e 0,2 kg **quando** somo **então** obtenho exatamente 0,3 kg. Quantidade negativa, item com quantidade zero e soma de kg com litros são recusados.
- **CA-02** (RF-01, RN-02) — **Dado** preço unitário de R$ 0,10 **quando** calculo o total de 3 unidades **então** obtenho R$ 0,30. Um total de R$ 1,005 vira R$ 1,01.
- **CA-03** (RF-02, RF-03, RN-03) — **Dado** uma entrada ou baixa já confirmada ou cancelada **quando** tento editar, confirmar ou cancelar **então** a operação é recusada.
- **CA-04** (RF-02, RF-03, RN-04) — **Dado** um rascunho com todos os itens excluídos **quando** confirmo **então** a operação é recusada. Com um item incluído, o rascunho passa a confirmado e produz o evento correspondente.
- **CA-05** (RF-03, RN-05) — **Dado** saldo 2 e uma baixa de 5 **quando** o preview é montado **então** o item traz o aviso `exceeds_stock`. Confirmar sem autorizar é recusado; autorizando, saem 2 e o saldo fica 0.
- **CA-06** (RF-04) — **Dado** saldo 5 **quando** somo 3 e depois subtraio 2 **então** o saldo é 6 e existem as movimentações de 5 para 8 e de 8 para 6.
- **CA-07** (RF-04, RNF-02) — **Dado** saldo 10 **quando** duas transações subtraem 3 e 4 em paralelo **então** o saldo final é 3 e o saldo anterior da segunda movimentação é igual ao posterior da primeira.
- **CA-08** (RF-04, RNF-03) — **Dado** os produtos A e B **quando** duas transações alteram A, B e B, A em paralelo **então** ambas terminam com sucesso.
- **CA-09** (RF-04) — **Dado** uma falha depois de alterar o saldo e antes do commit **quando** a transação termina **então** saldo, movimentações e auditoria ficam como antes.
- **CA-10** (RF-05, RN-06) — **Dado** os cenários dos testes legados de estimativa e de quantidade sugerida **quando** rodam contra o domínio novo **então** produzem os mesmos resultados.
- **CA-11** (RF-06, RN-06) — **Dado** um produto com duas saídas **quando** registro a terceira **então** o consumo semanal e o ciclo ficam gravados. Com menos de três, nada é gravado.
- **CA-12** (RF-07, RNF-04) — **Dado** uma alteração de saldo feita por `inventory` **quando** consulto a auditoria **então** encontro valores, momento, origem e pessoa. Uma alteração feita direto no banco, como a do legado, também é registrada, sem pessoa. Mudar só o nome não gera registro.
- **CA-13** (RN-09) — **Dado** um registro de auditoria **quando** tento alterá-lo ou apagá-lo **então** o banco recusa.
- **CA-14** (RF-08, RN-08) — **Dado** o catálogo ligado a `inventory` **quando** cadastro um produto com saldo 5 e depois corrijo para 7 **então** o comportamento é o mesmo de antes, as duas mudanças aparecem na auditoria e a implementação transitória não existe mais.
- **CA-15** (RF-08, RN-07) — **Dado** um produto da casa movimentado por dois membros **quando** um deles abre o detalhe **então** vê as movimentações dos dois.
- **CA-16** (RF-09, RNF-05) — **Dado** outro módulo **quando** pede estimativas de 2 ou de 20 produtos **então** recebe as do escopo com o mesmo número de consultas.
- **CA-17** (RNF-01) — **Dado** o módulo `inventory` **quando** rodo `pnpm verify` **então** o lint de arquitetura passa, e os testes de domínio rodam sem banco.
- **CA-18** (RF-08, RNF-04) — **Dado** o banco migrado **quando** rodo `pnpm test:e2e` **então** passa sem mudar as verificações do teste de fluxo.

## Fora de escopo
- Rotas de entrada e de baixa — specs 009, 010 e 011.
- Publicação dos eventos pelo outbox — Etapa 5.
- Conversão entre unidades (g para kg) — o legado não converte e os leitores usam `un` quando não reconhecem a unidade.
- Tela ou rota para consultar a auditoria — por enquanto ela serve à investigação direto no banco.
- Trocar o cálculo de estimativa usado pelo monitor legado — Etapa 6.
- Separar o saldo numa tabela própria — ver [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md).

## Perguntas em aberto
- —
