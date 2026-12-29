# 00 — Status atual

**Atualizado em:** 2026-12-29
**Etapa atual:** [Etapa 4](./05-roadmap.md#etapa-4--núcleo-do-estoque-entrada-e-baixa) — em andamento; os rascunhos de entrada e de baixa e os atalhos de consumo estão em `inventory`.

## O que existe hoje

| Peça | Pasta | Stack | Hospedagem |
|------|-------|-------|------------|
| API | `apps/api/` | NestJS 12, TypeScript, Prisma 7; porta de entrada única; atende as rotas de conta, casa e catálogo (módulos `account`, `household` e `catalog`); o módulo `inventory` cuida do saldo, da auditoria de saldo e das rotas de rascunho de entrada e de baixa, de nota fiscal e dos atalhos de consumo | [Render **Free**](https://estoque-inteligente-service-api.onrender.com/health), em Docker (dorme após inatividade) |
| API legada | `legacy/api/` | Node + Express, JavaScript, `pg` puro, Joi, Winston; atende as rotas de negócio ainda não migradas | No mesmo processo da API |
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
- **Acoplamento:** confirmar uma compra atualiza estoque, financeiro e lista no mesmo serviço; regras de negócio misturadas com SQL.
- **Rate limit de IA em memória** e jobs (digest, monitor) dependentes de script manual.
- **Token em `sessionStorage`:** funciona no navegador, mas no app nativo exigiria login a cada abertura.

## Próximos passos

1. Ler as seções do material citadas na Etapa 4 do [roadmap](./05-roadmap.md#etapa-4--núcleo-do-estoque-entrada-e-baixa).
2. A [spec 008](./specs/008-dominio-inventory/spec.md) foi concluída: `inventory` assumiu o saldo e o histórico usados pelo catálogo, e toda alteração de saldo fica em `stock_balance_audits`. A [spec 009](./specs/009-entrada-texto-foto-nf/spec.md) levou para `inventory` os rascunhos de entrada por texto, foto, nota fiscal e preenchimento manual. A [spec 010](./specs/010-baixa/spec.md) levou os rascunhos de baixa e os atalhos de consumo. As confirmações de entrada e de baixa continuam no legado.
3. Executar a [spec 011](./specs/011-confirmacao-idempotente/tasks.md), a partir de EI-140.

### Pendências que não bloqueiam

- Oferecer a exclusão de conta no web (EI-084) quando as telas de conta forem convertidas na Etapa 7. Hoje a rota existe, mas nenhuma tela a chama.
- Conferir a leitura de nota fiscal com uma nota real. Os leitores de `inventory` foram testados com páginas de exemplo sintéticas.
- Religar o e-mail quando houver domínio próprio.

## Histórico de etapas

| Etapa | Início | Fim | Specs |
|-------|--------|-----|-------|
| 0 | 2026-11-12 | 2026-12-29 | [001](./specs/001-custo-zero-legado/spec.md) |
| 1 | 2026-12-29 | 2026-12-29 | [002](./specs/002-monorepo-e-ci/spec.md) |
| 2 | 2026-12-29 | 2026-12-29 | [003](./specs/003-api-nest-esqueleto/spec.md), [004](./specs/004-strangler-fig/spec.md) |
| 3 | 2026-12-29 | 2026-12-29 | [005](./specs/005-modulo-account/spec.md), [006](./specs/006-modulo-household/spec.md), [007](./specs/007-modulo-catalog/spec.md) |
| 4 | 2026-12-29 | — | [008](./specs/008-dominio-inventory/spec.md), [009](./specs/009-entrada-texto-foto-nf/spec.md), [010](./specs/010-baixa/spec.md) |
