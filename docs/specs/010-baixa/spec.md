# 010 — Baixa de estoque

**Status:** concluída
**Contexto (módulo):** estoque
**Etapa:** [4](../../05-roadmap.md#etapa-4--núcleo-do-estoque-entrada-e-baixa)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md), [ADR-0023](../../adr/0023-saldo-no-cadastro-de-produto-durante-a-migracao.md), [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md), [ADR-0026](../../adr/0026-atalhos-de-baixa-durante-a-migracao.md)

## Problema
Os rascunhos de baixa continuam no legado e confiam no saldo disponível informado pelo cliente. Os atalhos de consumo da tela do produto também seguem no legado, sujeitos a perder alterações simultâneas, e não existe um jeito de abrir um rascunho de baixa escolhendo produtos.

## Objetivo
O módulo `inventory` cuida dos rascunhos de baixa e dos atalhos de consumo. O web legado funciona igual, os avisos do preview usam o saldo real e passa a existir um rascunho aberto a partir de produtos escolhidos.

## Requisitos funcionais
- **RF-01** — O sistema cria um rascunho de baixa a partir de texto livre, digitado ou ditado.
- **RF-02** — O sistema cria um rascunho de baixa a partir de produtos escolhidos, manualmente ou por um lembrete de consumo.
- **RF-03** — O assistente legado cria rascunhos de baixa pelo módulo `inventory`.
- **RF-04** — O sistema lista as baixas da pessoa por situação e mostra o detalhe de uma delas.
- **RF-05** — A pessoa pode editar os itens de um rascunho.
- **RF-06** — A pessoa pode cancelar um rascunho ou todos os seus rascunhos de uma vez.
- **RF-07** — O sistema atende o atalho de consumo de uma quantidade de um produto.
- **RF-08** — O sistema atende o atalho que marca um produto como esgotado.
- **RF-09** — Toda rota tem contratos, aparece no OpenAPI e, quando existia no legado, sai de lá.

## Regras de negócio
- **RN-01** — Rotas, campos, status e mensagens de erro de negócio são os mesmos do legado, salvo as diferenças registradas no design.
- **RN-02** — Operações sobre rascunhos não alteram o saldo. A única exceção de escrita sem rascunho são os dois atalhos do [ADR-0026](../../adr/0026-atalhos-de-baixa-durante-a-migracao.md).
- **RN-03** — Uma baixa pertence a quem a criou. Itens só podem ser ligados a produtos do escopo.
- **RN-04** — Na leitura de texto, itens sem produto correspondente são descartados. Se nenhum sobrar, o rascunho não é criado.
- **RN-05** — O saldo disponível de cada item vem do estoque no momento da gravação. O aviso é `product_not_found` sem produto e `exceeds_stock` quando a quantidade passa do saldo.
- **RN-06** — Num rascunho por produtos, a quantidade omitida é a usual sugerida ou, sem sugestão, 1.
- **RN-07** — A leitura de texto segue as mesmas regras de IA, limite diário e casamento da [spec 009](../009-entrada-texto-foto-nf/spec.md).
- **RN-08** — O atalho de consumo recusa quantidade maior que o saldo. O atalho de esgotado zera o saldo e, se já estiver zerado, não registra movimentação.
- **RN-09** — Depois de um atalho, a estimativa de consumo é atualizada e os alertas são reavaliados, sem afetar a resposta se a reavaliação falhar.
- **RN-10** — Só rascunhos podem ser editados ou cancelados.

## Requisitos não funcionais
- **RNF-01** — Atalhos simultâneos sobre o mesmo produto nunca perdem uma alteração.
- **RNF-02** — Um rascunho tem no máximo 200 itens.
- **RNF-03** — Montar um rascunho e listar baixas fazem um número fixo de consultas.
- **RNF-04** — Logs não contêm o texto enviado nem os nomes dos itens.

## Critérios de aceite
- **CA-01** (RF-01, RN-02, RN-04, RN-05) — **Dado** "Leite" com saldo 2 **quando** envio "dê baixa em 3 leite" **então** recebo `201` com um rascunho cujo item tem `availableQty` 2 e aviso `exceeds_stock`, e o saldo continua 2.
- **CA-02** (RF-01, RN-04) — **Dado** um texto sem nenhum produto do estoque **quando** envio **então** recebo `422` com a mensagem do legado.
- **CA-03** (RN-07) — **Dado** o limite diário esgotado em entradas **quando** envio texto de baixa **então** recebo `429`.
- **CA-04** (RF-02, RN-06) — **Dado** um produto com quantidade usual 2 e outro sem histórico **quando** crio um rascunho sem informar quantidades **então** os itens vêm com 2 e 1.
- **CA-05** (RF-03) — **Dado** o assistente legado no processo único **quando** propõe uma baixa **então** o rascunho é criado por `inventory` com origem `chat`.
- **CA-06** (RF-04, RN-03) — **Dado** baixas minhas e de outra pessoa **quando** listo e pagino **então** vejo só as minhas. Abrir a de outra pessoa resulta em `404`.
- **CA-07** (RF-05, RN-03, RN-05) — **Dado** saldo real 2 **quando** salvo um item de 5 informando `availableQty` 100 **então** o rascunho guarda 2 e o aviso `exceeds_stock`. Produto de outra casa resulta em `404`.
- **CA-08** (RF-05, RF-06, RN-10) — **Dado** uma baixa confirmada **quando** tento editar ou cancelar **então** recebo `400`. Limpar rascunhos informa quantos foram cancelados.
- **CA-09** (RF-07, RN-08) — **Dado** saldo 5 **quando** consumo 2 pelo atalho **então** recebo o produto com saldo 3 e há uma movimentação de saída. Consumir 10 resulta em `400`.
- **CA-10** (RF-08, RN-08) — **Dado** saldo 4 **quando** marco como esgotado **então** o saldo vai a 0 com uma saída de 4. Repetir responde `200` sem nova movimentação.
- **CA-11** (RNF-01) — **Dado** saldo 10 **quando** dois atalhos consomem 3 e 4 em paralelo **então** o saldo final é 3. Com saldo 5, só um dos dois é aceito.
- **CA-12** (RN-09) — **Dado** um produto **quando** o marco como esgotado **então** o alerta de estoque é gerado. Se a reavaliação falhar, a resposta continua `200`.
- **CA-13** (RNF-02, RNF-03, RNF-04) — **Dado** rascunhos com 2 e com 50 produtos **quando** são montados **então** o número de consultas é o mesmo, e os logs não trazem nomes de itens. Enviar 201 itens resulta em `422`.
- **CA-14** (RF-09, RN-01) — **Dado** as rotas desta spec **quando** chamadas no processo único **então** vêm do Nest e obedecem ao contrato, e `pnpm test:e2e` passa sem mudar as verificações.
- **CA-15** (RN-01) — **Dado** o web legado sem alterações **quando** crio e reviso uma baixa e uso os atalhos da tela do produto **então** tudo funciona como antes.

## Fora de escopo
- Confirmar o rascunho de baixa — spec 011.
- Trocar os atalhos do web pelo fluxo de rascunho — Etapa 7.
- Gerar lembretes de consumo — continua no monitor legado até a Etapa 6.
- Desfazer uma baixa — não existe hoje.

## Perguntas em aberto
- —
