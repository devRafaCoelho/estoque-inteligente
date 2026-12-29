# ADR-0003 — Monorepo pnpm com contratos compartilhados em Zod

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
Hoje API, web e landing page são repositórios separados; o contrato entre API e web existe só no Swagger e no código de cada lado. Haverá ainda o app nativo (mesmo código do web) e a infra AWS.

## Decisão
- Um monorepo com **pnpm workspaces**: `apps/api`, `apps/web`, `packages/contracts`, `packages/config`, `infra/`, `legacy/api` (temporário), `docs/`.
- `packages/contracts` contém **schemas Zod** e os tipos inferidos; é a fonte única do contrato. A API valida com eles; o web os usa no cliente HTTP e nos formulários.
- Script único `pnpm verify` na raiz para typecheck, lint, lint de arquitetura e testes.
- A landing page continua em repositório próprio (fora do escopo atual).

## Alternativas consideradas
- **Repositórios separados + OpenAPI gerando tipos** — mais passos e sincronização manual de versões.
- **Turborepo/Nx** — úteis em escala; para 2 apps e 2 pacotes, pnpm workspaces bastam (pode-se adicionar Turborepo depois só para cache de build).
- **class-validator nos DTOs do Nest** — padrão comum, mas não é compartilhável com o front.

## Consequências
- Positivas: mudança de contrato quebra o build do lado que não acompanhou; uma PR cobre API e web.
- Negativas: histórico git dos repositórios antigos fica nos repositórios originais (arquivados).
- Revisitar se: surgir um cliente externo que não use TypeScript (aí publicar OpenAPI gerado dos mesmos schemas).
