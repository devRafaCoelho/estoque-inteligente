# ADR-0004 — API em NestJS + TypeScript como monolito modular

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
A API legada já segue camadas (routes → controllers → services → repositories), mas em JavaScript, sem injeção de dependência e com fronteiras fracas entre domínios. NestJS + TypeScript é muito pedido no mercado e o objetivo inclui praticá-lo.

## Decisão
- API em **NestJS + TypeScript `strict`**.
- **Monolito modular**: um deploy, um módulo Nest por contexto (`account`, `household`, `catalog`, `inventory`, `shopping`, `finance`, `dashboard`, `notifications`, `assistant`) e `shared/` transversal.
- Fronteiras verificadas por lint de arquitetura (dependency-cruiser): módulo não importa repositório nem domínio de outro; comunicação por serviço público exportado ou evento.
- Testes com Vitest (mesma ferramenta do web).

## Alternativas consideradas
- **Express + TypeScript** — menos estrutura pronta (DI, guards, pipes, interceptors) e menos aderente ao objetivo.
- **Microsserviços por contexto** — custo operacional alto para uma pessoa e volume doméstico ([ADR-0014](./0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md)).
- **Jest** (padrão do Nest) — funciona, mas Vitest unifica API e web e é mais rápido.

## Consequências
- Positivas: DI facilita testes com adapters em memória; fronteiras explícitas; módulos podem virar serviços no futuro se um dia fizer sentido.
- Negativas: mais cerimônia que Express; decorators e metadados exigem configuração de build (SWC) no Vitest.
- Revisitar se: algum módulo precisar escalar de forma independente.
