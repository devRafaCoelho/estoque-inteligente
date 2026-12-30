# ADR-0028 — Entregar o outbox sob demanda, manter `purchase` na resposta e publicar também os atalhos de baixa

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [012](../specs/012-outbox/spec.md)

## Contexto
A Etapa 5 implementa o outbox previsto no [ADR-0010](./0010-eventos-de-dominio-com-outbox.md). Três pontos ficaram em aberto:

- O ADR-0010 fala em "disparo após commit + polling curto". O Neon Free dorme quando ocioso, e a documentação do banco evita consultas periódicas que o mantenham acordado ([03-banco-de-dados.md](../03-banco-de-dados.md)).
- O [ADR-0025](./0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md) deixou para esta etapa o destino do campo `purchase` em `POST /api/intakes/:id/confirm`. O web legado usa a presença desse campo para escolher a mensagem de sucesso.
- O [ADR-0026](./0026-atalhos-de-baixa-durante-a-migracao.md) deixou em aberto se os atalhos `consume` e `mark-out` geram evento. Hoje eles reavaliam alertas depois do commit.

## Decisão
Este ADR complementa o ADR-0010, o ADR-0025 e o ADR-0026 e substitui os itens 4, 5 e 6 do ADR-0025.

1. **Worker sob demanda.** O worker roda na subida da API e depois de cada commit que gravou um evento. Só agenda uma nova verificação quando há evento aguardando nova tentativa ou quando o banco falhou. Sem pendências, não consulta o banco.
2. **Entrega pelo menos uma vez.** O worker reserva um evento por prazo limitado, com `FOR UPDATE SKIP LOCKED`. Cada consumidor grava `processed_events` e o próprio efeito numa única transação. Falhas são retentadas com espera crescente; esgotadas as tentativas, o evento fica guardado como falho.
3. **Contrato público dos eventos.** Os módulos trocam eventos num formato serializável, validado com Zod em `shared/outbox`. `inventory` traduz os eventos do seu domínio para esse formato.
4. **`purchase` continua na resposta.** Na confirmação, `inventory` reserva o id do gasto e o inclui no evento. A resposta traz esse id com o total, a loja e a data calculados a partir do mesmo evento, e o consumidor do financeiro cria o gasto com esse id e esses valores.
5. **Atalhos de baixa publicam `StockOutConfirmed`**, com `stockOutId` nulo, sempre que alteram o saldo. Quando os atalhos saírem na Etapa 7, o campo volta a ser sempre preenchido.
6. **Alertas pelo outbox.** A reavaliação de alertas após confirmações e atalhos vira um consumidor. Até a Etapa 6, ele chama o monitor legado a partir de `legacy-bridge/compat/`. A reavaliação feita por `catalog` continua como está até a Etapa 6.
7. **Nome estável por consumidor.** Enquanto um módulo consumidor não existir, a implementação transitória usa o mesmo nome que o módulo definitivo usará, para que a troca não repita efeitos.

## Alternativas consideradas
- **Polling contínuo** — mantém o Neon acordado enquanto a API estiver de pé e gasta as horas gratuitas.
- **Remover `purchase` ou devolvê-lo nulo** — quebra o contrato e muda a mensagem exibida no web.
- **Esperar o consumidor do financeiro antes de responder** — devolve ao caminho da confirmação a latência e as falhas que o outbox separa.
- **Manter o gasto na mesma transação** — contraria o ADR-0010 e o critério de pronto da Etapa 5.
- **Deixar os atalhos sem evento** — as baixas mais comuns do uso diário não atualizariam alertas nem lista.
- **Segurar o lock do evento durante toda a entrega** — ocupa uma das três conexões do pool e exige `SAVEPOINT` para isolar consumidores.

## Consequências
- Positivas: `inventory` não conhece os consumidores; o contrato HTTP não muda; o banco pode dormir; um efeito não se perde se o processo cair.
- Negativas / custos aceitos: o id devolvido em `purchase` pode ainda não existir no financeiro por alguns instantes; `inventory` continua sabendo calcular o total do gasto; um evento pendente só é retomado com a API no ar; não há ordem garantida entre eventos quando um deles aguarda nova tentativa, então os consumidores decidem pelo estado atual.
- O que faria revisitar a decisão: a conversão da tela de entrada na Etapa 7, que pode dispensar `purchase`, ou a necessidade de processar eventos com a API dormindo, com o agendador da Etapa 6 ou 9.
