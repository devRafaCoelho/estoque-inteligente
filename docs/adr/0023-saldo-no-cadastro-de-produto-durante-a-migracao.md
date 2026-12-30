# ADR-0023 — Manter temporariamente o saldo informado no cadastro e na edição de produto enquanto o web legado existir

**Status:** substituída por ADR-0032
**Data:** 2026-12-29
**Origem:** spec [007](../specs/007-modulo-catalog/spec.md)

## Contexto
A regra de produto 1 ([01-produto.md](../01-produto.md)) diz que nenhuma escrita de estoque acontece sem preview confirmado e que toda entrada ou baixa nasce como rascunho. O saldo pertence ao contexto de estoque, migrado na Etapa 4.

O legado grava saldo direto nas rotas de produto:

- `POST /api/products` e `POST /api/products/batch` aceitam quantidade inicial e registram uma movimentação de entrada;
- `PATCH /api/products/:id` aceita uma nova quantidade, sem movimentação;
- `POST /api/products/:id/consume` e `POST /api/products/:id/mark-out` fazem baixa imediata.

O web legado usa `POST /api/products/batch` no cadastro manual, envia `quantity` em toda edição pela tela do produto e usa `consume` e `mark-out` na mesma tela. A Etapa 3 exige que esse web funcione sem mudança, e o [ADR-0002](./0002-reestruturacao-incremental-strangler-fig.md) manda manter o contrato HTTP.

## Decisão
- **Exceção temporária:** `POST /api/products`, `POST /api/products/batch` e `PATCH /api/products/:id` continuam aceitando `quantity` com o mesmo comportamento do legado. Nenhuma rota nova ganha essa possibilidade.
- O módulo `catalog` não é dono do saldo. A escrita de `quantity` e da movimentação inicial passa por uma interface própria, implementada de forma transitória ([ADR-0022](./0022-efeitos-entre-contextos-antes-do-outbox.md)) e assumida por `inventory` na Etapa 4.
- Na edição, o saldo só é gravado quando o valor enviado difere do atual. Assim, editar outro campo não reescreve o saldo.
- `consume` e `mark-out` são baixas e ficam no legado. A spec de baixa da Etapa 4 decide como tratá-las.
- A exceção termina quando as telas de produto forem convertidas na Etapa 7. A partir daí, o cadastro e a correção de saldo passam pelo fluxo de preview de `inventory`. A spec da Etapa 7 define a retirada do campo ou a versão nova da rota.

## Alternativas consideradas
- **Recusar `quantity` agora** — quebra o cadastro manual e a edição de produtos no web legado.
- **Deixar criação e edição no legado até a Etapa 4** — divide o mesmo recurso entre duas implementações e só adia o conflito, porque o web continua igual até a Etapa 7.
- **Adaptar o web legado agora** — contraria o critério de pronto da Etapa 3 e investe em código que será substituído.
- **Migrar também `consume` e `mark-out` para `catalog`** — traria regras de baixa e estimativa de consumo para o módulo errado.

## Consequências
- Positivas: o catálogo é migrado na Etapa 3 sem afetar o uso diário; a exceção fica registrada, isolada e com prazo.
- Negativas / custos aceitos: até a Etapa 7 ainda existe escrita de saldo fora do fluxo de rascunho; a edição de quantidade continua sem movimentação e sujeita a sobrescrever uma alteração simultânea.
- O que faria revisitar a decisão: a auditoria de saldo da Etapa 4 exigir movimentação para toda alteração, ou a conversão das telas de produto ser antecipada.
