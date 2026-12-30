# ADR-0027 — Aceitar `Idempotency-Key` como opcional na confirmação enquanto o web legado existir

**Status:** substituída por ADR-0032
**Data:** 2026-12-29
**Origem:** spec [011](../specs/011-confirmacao-idempotente/spec.md)

## Contexto
A arquitetura alvo ([02-arquitetura.md](../02-arquitetura.md)) prevê o header `Idempotency-Key` obrigatório em `confirm` de entrada e de baixa. O web legado não envia esse header, e o cliente HTTP tipado só chega na Etapa 7. Tornar um dado obrigatório quebra o contrato, o que pelas convenções exige ADR e nova versão de rota ([ADR-0002](./0002-reestruturacao-incremental-strangler-fig.md)).

O próprio rascunho já identifica a operação: ele só pode sair de `draft` uma vez.

## Decisão
- `POST /api/intakes/:id/confirm` e `POST /api/stock-outs/:id/confirm` aceitam `Idempotency-Key`. Quando o header vem, repetir a mesma requisição com a mesma chave em até 24 horas devolve a resposta original.
- Com ou sem chave, a transição `draft → confirmed` é atômica. O estoque nunca é alterado duas vezes pelo mesmo rascunho.
- Sem chave, uma segunda confirmação recebe o mesmo `400` do legado.
- A chave passa a ser obrigatória quando as telas de entrada e de baixa forem convertidas na Etapa 7. A spec dessa conversão define como exigir o header.

## Alternativas consideradas
- **Exigir a chave agora e adaptar o web legado** — a mudança no web é pequena, mas quebra versões antigas do PWA em cache e antecipa trabalho do cliente HTTP.
- **Criar `/api/v2` só para exigir a chave** — duas rotas com a mesma lógica durante três etapas.
- **Dispensar a chave e confiar só no estado do rascunho** — evita duplicar estoque, mas quem repete após uma queda de rede recebe erro em vez da confirmação. A sincronização offline da Etapa 11 conta com a chave.

## Consequências
- Positivas: o mecanismo fica pronto e testado na Etapa 4; o web legado funciona sem mudança; a proteção contra duplicidade vale para todos.
- Negativas / custos aceitos: até a Etapa 7 o uso diário não aproveita a repetição da resposta; há dois caminhos de código para testar.
- O que faria revisitar a decisão: erros de "já confirmada" incomodarem no uso diário antes da Etapa 7.
