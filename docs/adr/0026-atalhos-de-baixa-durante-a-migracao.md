# ADR-0026 — Manter temporariamente os atalhos de baixa imediata enquanto o web legado existir

**Status:** substituída por ADR-0032
**Data:** 2026-12-29
**Origem:** spec [010](../specs/010-baixa/spec.md)

## Contexto
A regra de produto 1 ([01-produto.md](../01-produto.md)) diz que nenhuma escrita de estoque acontece sem preview confirmado e que toda baixa nasce como rascunho.

`POST /api/products/:id/consume` e `POST /api/products/:id/mark-out` fazem a baixa na hora. O [ADR-0023](./0023-saldo-no-cadastro-de-produto-durante-a-migracao.md) deixou as duas rotas no legado e encarregou a spec de baixa de decidir o que fazer com elas.

No web legado, `consume` é chamado depois que a pessoa informa a quantidade num diálogo da tela do produto. Os lembretes de "usei o usual" abrem esse mesmo diálogo. `mark-out` é um botão de um clique. O teste de fluxo `apiFlow.test.mjs` cobre as duas rotas. Enquanto elas ficarem no legado, continuam sujeitas ao lost update, e a Etapa 4 exige que a baixa seja atendida pelo Nest.

## Decisão
Este ADR complementa o ADR-0023.

- **Exceção temporária:** `consume` e `mark-out` passam para `inventory` com o mesmo contrato e o mesmo comportamento do legado. Nenhuma rota nova grava saldo sem rascunho.
- As duas usam o mesmo mecanismo de saldo, razão e estimativa da confirmação de baixa, e cada alteração fica na auditoria com a origem identificada.
- A Etapa 4 cria `POST /api/stock-outs`, que abre um rascunho de baixa a partir de produtos escolhidos. Esse é o caminho que substituirá os atalhos.
- A exceção termina junto com a do ADR-0023, quando a tela do produto for convertida na Etapa 7. A partir daí, os atalhos abrem um rascunho e as duas rotas são retiradas.

## Alternativas consideradas
- **Adaptar o web legado agora** — cumpre a regra mais cedo, mas investe em telas que serão reescritas e acrescenta um passo ao uso diário antes de o novo fluxo ser desenhado.
- **Deixar as rotas no legado até a Etapa 7** — mantém o lost update e impede desligar o legado na Etapa 6.
- **Criar e confirmar um rascunho dentro da mesma requisição** — só aparenta cumprir a regra, porque ninguém revisa esse rascunho.
- **Recusar as chamadas** — quebra a tela do produto e os lembretes de consumo.

## Consequências
- Positivas: toda escrita de saldo passa pelo mesmo mecanismo seguro; o uso diário não muda; o substituto já existe quando a Etapa 7 começar.
- Negativas / custos aceitos: até a Etapa 7 continua havendo baixa sem rascunho, inclusive a de um clique; a Etapa 5 precisa decidir se esses atalhos também geram evento.
- O que faria revisitar a decisão: baixas acidentais frequentes por `mark-out`, ou a conversão da tela do produto ser antecipada.
