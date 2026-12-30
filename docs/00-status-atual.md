# 00 — Status atual

**Atualizado em:** 2026-12-29
**Etapa atual:** [Etapa 6](./05-roadmap.md#etapa-6--notificações-e-assistente-desligar-o-legado) — em andamento.

## O que existe hoje

| Peça | Pasta | Stack | Hospedagem |
|------|-------|-------|------------|
| API | `apps/api/` | NestJS 12, TypeScript, Prisma 7; porta de entrada única; atende as rotas de conta, casa e catálogo (módulos `account`, `household` e `catalog`); o módulo `inventory` cuida de todo o estoque: saldo, auditoria, entradas, notas fiscais e baixas; `finance`, `shopping` e `dashboard` atendem financeiro, lista e painel, com efeitos da confirmação entregues por outbox | [Render **Free**](https://estoque-inteligente-service-api.onrender.com/health), em Docker (dorme após inatividade) |
| API legada | `legacy/api/` | Node + Express, JavaScript, `pg` puro, Joi, Winston; atende só notificações e assistente | No mesmo processo da API |
| Banco | `apps/api/prisma/migrations/` | PostgreSQL 17 com migrations do Prisma | **Neon Free** (`production` e `dev`, Oregon); localmente, Docker Compose |
| Web app | `apps/web/` | React 18 + Vite, JavaScript, MUI, PWA | [Vercel](https://estoque-inteligente-client.vercel.app) |
| Landing page | `estoque-inteligente-lading-page/` | HTML/CSS/JS estático | Vercel (fora do escopo e do monorepo) |

API, web, `docs/` e `.cursor/` vivem no monorepo pnpm [devRafaCoelho/estoque-inteligente](https://github.com/devRafaCoelho/estoque-inteligente). O [README](../README.md) explica como rodar o projeto. Os repositórios antigos da API e do web estão arquivados no GitHub.

A `main` só aceita mudanças por PR com CI verde. O Render publica depois que o CI passa, e os previews da Vercel não acessam a API de produção. O banco de produção começou vazio em 2026-11-12. As URLs do Neon ficam em `~/.estoque-inteligente-secrets/`, fora do workspace.

### Funcionalidades entregues na versão legada

Login (e-mail/senha e Google), entrada de compra (texto, voz no navegador, foto do cupom, QR da NF-e em SP/MG/BA/RJ/PR, manual) com preview obrigatório, baixa, produtos, dashboard, lista de compras (com modo "paper", compartilhamento e estimativa de gasto), financeiro, chat com IA, alertas (in-app, Web Push, digest por e-mail) e conta familiar. Detalhes em [01-produto.md](./01-produto.md).

### Problemas conhecidos que motivam a reestruturação

- ~~**Custo:** API e banco no Render só ficam ativos em plano pago.~~ Resolvido na Etapa 0 (Render Free + Neon Free).
- **E-mail desligado em produção:** o Render Free bloqueia SMTP, então boas-vindas, reset de senha, convite e digest não chegam por e-mail. O envio volta quando houver domínio próprio ([ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md)).
- **Sem tipos:** a API legada e o web seguem em JavaScript. A base da API nova já é TypeScript, com contratos em Zod.
- ~~**Sem migrations:** o schema vivia num único `database.sql`.~~ Resolvido na Etapa 2 (migrations do Prisma, aplicadas na subida do container).
- ~~**Cupom em disco:** a foto era gravada em `uploads/` e não era apagada após o parse.~~ Resolvido na Etapa 0 (processada só em memória).
- **Acoplamento:** os efeitos da confirmação já passam pelo outbox, mas no que resta do legado, regras de negócio seguem misturadas com SQL.
- **Rate limit de IA em memória** e jobs (digest, monitor) dependentes de script manual.
- **Token em `sessionStorage`:** funciona no navegador, mas no app nativo exigiria login a cada abertura.

## Próximos passos

1. Ler as seções do material citadas na Etapa 6 do [roadmap](./05-roadmap.md#etapa-6--notificações-e-assistente-desligar-o-legado).
2. Executar as specs [016](./specs/016-modulo-notifications/spec.md), [017](./specs/017-modulo-assistant/spec.md) e [018](./specs/018-desligar-legado/spec.md), começando em EI-178. Na Etapa 6, substituir as implementações de `legacy-bridge/compat/` e as pontes do assistente, e decidir se o agendador dispensa a reavaliação de alertas antes do painel ([ADR-0029](./adr/0029-consultas-de-leitura-entre-contextos.md)).

### Pendências que não bloqueiam

- Oferecer a exclusão de conta no web (EI-084) quando as telas de conta forem convertidas na Etapa 7. Hoje a rota existe, mas nenhuma tela a chama.
- Conferir a leitura de nota fiscal com uma nota real. Os leitores de `inventory` foram testados com páginas de exemplo sintéticas.
- Na Etapa 7, enviar `Idempotency-Key` pelo web e torná-la obrigatória ([ADR-0027](./adr/0027-idempotency-key-opcional-durante-a-migracao.md)), e trocar os atalhos de baixa pelo rascunho ([ADR-0026](./adr/0026-atalhos-de-baixa-durante-a-migracao.md)).
- Na Etapa 7, gravar a marcação de itens na tela da lista e corrigir o texto "(undefined sem preço)" da lista compartilhada.
- Na Etapa 8, permitir reprocessar eventos falhos do outbox e medir o atraso.
- Religar o e-mail quando houver domínio próprio.

## Histórico de etapas

| Etapa | Início | Fim | Specs |
|-------|--------|-----|-------|
| 0 | 2026-11-12 | 2026-12-29 | [001](./specs/001-custo-zero-legado/spec.md) |
| 1 | 2026-12-29 | 2026-12-29 | [002](./specs/002-monorepo-e-ci/spec.md) |
| 2 | 2026-12-29 | 2026-12-29 | [003](./specs/003-api-nest-esqueleto/spec.md), [004](./specs/004-strangler-fig/spec.md) |
| 3 | 2026-12-29 | 2026-12-29 | [005](./specs/005-modulo-account/spec.md), [006](./specs/006-modulo-household/spec.md), [007](./specs/007-modulo-catalog/spec.md) |
| 4 | 2026-12-29 | 2026-12-29 | [008](./specs/008-dominio-inventory/spec.md), [009](./specs/009-entrada-texto-foto-nf/spec.md), [010](./specs/010-baixa/spec.md), [011](./specs/011-confirmacao-idempotente/spec.md) |
| 5 | 2026-12-29 | 2026-12-29 | [012](./specs/012-outbox/spec.md), [013](./specs/013-modulo-finance/spec.md), [014](./specs/014-modulo-shopping/spec.md), [015](./specs/015-dashboard-cqrs/spec.md) |
