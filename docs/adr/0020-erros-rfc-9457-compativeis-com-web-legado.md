# ADR-0020 — Erros RFC 9457 com campos de compatibilidade para o web legado

**Status:** substituída por ADR-0032
**Data:** 2026-12-29
**Origem:** spec [003](../specs/003-api-nest-esqueleto/spec.md)

## Contexto
O [ADR-0002](./0002-reestruturacao-incremental-strangler-fig.md) manda manter o contrato HTTP do legado em cada módulo migrado, e a Etapa 3 exige que o web legado funcione sem mudança. Ao mesmo tempo, a arquitetura alvo define erros no formato RFC 9457 nas rotas do Nest.

O web legado lê a mensagem em `error` (`apps/web/src/services/apiClient.js`) e os detalhes em `details`, que pode ser uma lista de mensagens (`IntakePreviewPage`) ou um objeto com `code`, `fallback` e `supported` (`utils/intake/nfError.js`). O legado responde `422` para dados inválidos. O tratamento de RFC 9457 na interface só chega na Etapa 7.

## Decisão
- Toda resposta de erro das rotas do Nest usa `application/problem+json` com `type`, `title`, `status`, `detail` e `instance`. Erros de validação trazem também `errors[]`, com `field` e `message`.
- Enquanto o web legado existir, a resposta inclui os campos de extensão `error` (igual a `detail`) e `details` (no mesmo formato que o legado usava naquela rota).
- Cada rota migrada mantém os status HTTP do legado, inclusive `422` para dados inválidos.
- Os campos `error` e `details` são removidos depois que o web passar a ler apenas os campos do RFC 9457 (Etapa 7).

## Alternativas consideradas
- **Só RFC 9457 desde já** — o web legado mostraria "Erro na requisição (422)" no lugar das mensagens e perderia as alternativas sugeridas nos erros de NF-e.
- **Manter só o formato legado até a Etapa 7** — adia o padrão e contraria o critério de pronto da Etapa 2.
- **Adaptar o web legado agora** — mexe em código que será substituído e contraria o critério de pronto da Etapa 3.

## Consequências
- Positivas: o padrão novo vale desde a primeira rota e o web legado continua funcionando.
- Negativas / custos aceitos: informação duplicada na resposta; o formato de `details` de cada rota precisa ser conferido na migração.
- O que faria revisitar a decisão: antecipar a conversão do cliente HTTP do web para antes da Etapa 3.
