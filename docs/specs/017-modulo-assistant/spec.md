# 017 — Módulo do assistente

**Status:** concluída
**Contexto (módulo):** assistente
**Etapa:** [6](../../05-roadmap.md#etapa-6--notificações-e-assistente-desligar-o-legado)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md), [ADR-0029](../../adr/0029-consultas-de-leitura-entre-contextos.md)

## Problema
O assistente é a última parte no legado. Ele depende de pontes para falar com os módulos novos, está preso a um provedor de IA e mantém um limite diário separado do restante da API.

## Objetivo
O chat continua funcionando como antes, agora na API nova, com provedor de IA e limite de uso trocáveis.

## Requisitos funcionais
- **RF-01** — O sistema devolve a conversa mais recente da pessoa, criando uma se não houver.
- **RF-02** — O sistema grava a mensagem da pessoa e a resposta do assistente.
- **RF-03** — O assistente responde sobre estoque, lista e gastos e propõe entradas, baixas e itens de lista.
- **RF-04** — Um modelo de linguagem escolhe a ferramenta; sem modelo ou em caso de falha, regras fixas escolhem.
- **RF-05** — Cada pessoa tem um limite diário de mensagens.
- **RF-06** — As rotas têm contrato e saem do legado, junto com as pontes do assistente.

## Regras de negócio
- **RN-01** — Rotas e campos são os do legado. Conversas são pessoais; estoque, lista e gastos seguem o escopo.
- **RN-02** — O assistente nunca altera o estoque nem a lista: cria rascunhos de origem `chat` ou mostra sugestões para revisão.
- **RN-03** — A conversa mostra as 40 mensagens mais recentes, e o modelo recebe as 12 anteriores.
- **RN-04** — O limite padrão é de 40 mensagens por dia, separado do limite de interpretações; `0` desliga.
- **RN-05** — Erros de negócio viram resposta no chat. Detalhes internos nunca são mostrados.
- **RN-06** — Excluir a conta apaga as conversas.

## Requisitos não funcionais
- **RNF-01** — A chamada ao modelo tem prazo máximo de 20 segundos e acontece fora de transação.
- **RNF-02** — Logs não trazem o texto das mensagens.
- **RNF-03** — As ferramentas só usam serviços públicos de outros módulos.

## Critérios de aceite
- **CA-01** (RF-01, RN-01) — **Dado** uma pessoa sem conversa **quando** abro o chat duas vezes **então** recebo a mesma conversa.
- **CA-02** (RF-02, RN-01, RN-03) — **Dado** uma conversa **quando** envio uma mensagem **então** recebo a pergunta, a resposta e o histórico em ordem. Usar a conversa de outra pessoa resulta em `404`.
- **CA-03** (RF-03, RN-01) — **Dado** 3 kg de arroz na casa **quando** um membro pergunta quanto tem **então** a resposta informa 3 kg.
- **CA-04** (RF-03, RN-02) — **Dado** um pedido de compra ou baixa **quando** enviado **então** nasce um rascunho `chat` e o saldo não muda.
- **CA-05** (RF-03, RN-02) — **Dado** produtos zerados e gastos **quando** peço a lista ou uma dica **então** recebo sugestões sem gravar e o resumo do mês.
- **CA-06** (RF-04, RNF-01) — **Dado** um modelo configurado **quando** ele escolhe uma ferramenta **então** ela é executada. Se falhar ou vier vazio, as regras fixas respondem.
- **CA-07** (RF-05, RN-04) — **Dado** o limite atingido **quando** envio outra mensagem **então** recebo `429`, e a cota de interpretações segue intacta.
- **CA-08** (RN-05, RNF-02) — **Dado** uma baixa de produto inexistente ou uma falha interna **quando** a ferramenta roda **então** a resposta é segura e o log não traz a mensagem.
- **CA-09** (RF-06, RN-06, RNF-03) — **Dado** as rotas **quando** chamadas **então** obedecem ao contrato e não existem no legado. Excluir a conta apaga as conversas.
- **CA-10** (RN-01) — **Dado** o web legado sem alterações **quando** converso com o assistente **então** recebo respostas e abro o preview de uma proposta.

## Fora de escopo
- Novas ferramentas e várias conversas — a migração preserva o comportamento.
- Limite em Redis — uma única instância da API.

## Perguntas em aberto
- —
