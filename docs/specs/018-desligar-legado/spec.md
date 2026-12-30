# 018 — Desligar a API legada

**Status:** concluída
**Contexto (módulo):** plataforma
**Etapa:** [6](../../05-roadmap.md#etapa-6--notificações-e-assistente-desligar-o-legado)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)

## Problema
Depois das specs 016 e 017, nenhuma rota de negócio resta no legado, mas o despachante, o código Express e as dependências dele continuam no repositório e na imagem.

## Objetivo
A API Nest atende tudo sozinha, a pasta `legacy/` deixa de existir e a Etapa 6 termina.

## Requisitos funcionais
- **RF-01** — O Nest atende todas as requisições, sem despachante nem fallback.
- **RF-02** — `legacy/` e `legacy-bridge/` são removidos, com suas referências em build, imagem, scripts e lint.
- **RF-03** — Os testes que dependiam do legado continuam provando o comportamento útil sem ele.
- **RF-04** — A documentação e as regras do projeto refletem o fim da migração da API.

## Regras de negócio
- **RN-01** — Sessões e senhas criadas pelo legado continuam válidas.
- **RN-02** — O contrato HTTP usado pelo web não muda.

## Requisitos não funcionais
- **RNF-01** — Rota desconhecida responde `404` em RFC 9457.
- **RNF-02** — O desligamento gracioso e a preparação do banco no container continuam funcionando.
- **RNF-03** — Nenhuma migration destrutiva.

## Critérios de aceite
- **CA-01** (RF-01, RNF-01) — **Dado** a API no ar **quando** chamo uma rota desconhecida **então** recebo `404` em Problem Details com id de requisição.
- **CA-02** (RF-02) — **Dado** o repositório **quando** procuro `legacy/` e `@estoque/legacy-api` **então** não existem no código nem na configuração.
- **CA-03** (RF-03, RN-01) — **Dado** um token e um hash no formato do legado **quando** usados **então** a API os aceita.
- **CA-04** (RF-03, RNF-02) — **Dado** o CI **quando** roda **então** `pnpm verify`, o fluxo ponta a ponta e o teste da imagem passam.
- **CA-05** (RN-02) — **Dado** o web legado sem alterações **quando** percorro os fluxos principais **então** funcionam.
- **CA-06** (RF-04, RNF-03) — **Dado** a documentação **quando** lida **então** a Etapa 6 consta como encerrada.

## Fora de escopo
- Conversão do web — Etapa 7.
- Separar o saldo numa tabela própria — sem necessidade atual; a divisão por colunas do ADR-0025 continua.

## Perguntas em aberto
- —
