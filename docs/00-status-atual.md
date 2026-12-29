# 00 — Status atual

**Atualizado em:** 2026-12-29
**Etapa atual:** [Etapa 1](./05-roadmap.md#etapa-1--fundação-do-monorepo) — em andamento; [spec 002](./specs/002-monorepo-e-ci/tasks.md) em execução.

## O que existe hoje (versão legada)

| Peça | Pasta | Stack | Hospedagem |
|------|-------|-------|------------|
| API | `estoque-inteligente-service-api/` | Node + Express, JavaScript, `pg` puro, Joi, Winston | [Render **Free**](https://estoque-inteligente-service-api.onrender.com/health) (dorme após inatividade) |
| Banco | `estoque-inteligente-service-api/database.sql` | PostgreSQL 17, schema único sem migrations | **Neon Free** (`production` e `dev`, Oregon) |
| Web app | `estoque-inteligente-client/` | React 18 + Vite, JavaScript, MUI, PWA | [Vercel](https://estoque-inteligente-client.vercel.app) |
| Landing page | `estoque-inteligente-lading-page/` | HTML/CSS/JS estático | Vercel (fora do escopo atual) |

Cada pasta é um repositório git separado. A raiz do workspace (com `docs/` e `.cursor/`) é o monorepo [devRafaCoelho/estoque-inteligente](https://github.com/devRafaCoelho/estoque-inteligente), que recebe a API e o web ao longo da Etapa 1.

Os repositórios legados têm só a `main`, sem CI: cada push nela vai direto para produção. O banco de produção começou vazio em 2026-11-12. As URLs do Neon ficam em `~/.estoque-inteligente-secrets/`, fora do workspace.

### Funcionalidades entregues na versão legada

Login (e-mail/senha e Google), entrada de compra (texto, voz no navegador, foto do cupom, QR da NF-e em SP/MG/BA/RJ/PR, manual) com preview obrigatório, baixa, produtos, dashboard, lista de compras (com modo "paper", compartilhamento e estimativa de gasto), financeiro, chat com IA, alertas (in-app, Web Push, digest por e-mail) e conta familiar. Detalhes em [01-produto.md](./01-produto.md).

### Problemas conhecidos que motivam a reestruturação

- ~~**Custo:** API e banco no Render só ficam ativos em plano pago.~~ Resolvido na Etapa 0 (Render Free + Neon Free).
- **E-mail desligado em produção:** o Render Free bloqueia SMTP, então boas-vindas, reset de senha, convite e digest não chegam por e-mail. O envio volta quando houver domínio próprio ([ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md)).
- **Sem tipos:** API e web em JavaScript; contratos da API só no Swagger.
- **Sem migrations:** schema consolidado num único `database.sql`.
- ~~**Cupom em disco:** a foto era gravada em `uploads/` e não era apagada após o parse.~~ Resolvido na Etapa 0 (processada só em memória).
- **Acoplamento:** confirmar uma compra atualiza estoque, financeiro e lista no mesmo serviço; regras de negócio misturadas com SQL.
- **Rate limit de IA em memória** e jobs (digest, monitor) dependentes de script manual.
- **Token em `sessionStorage`:** funciona no navegador, mas no app nativo exigiria login a cada abertura.

## Próximos passos

1. Ler as seções do material citadas na Etapa 1 do [roadmap](./05-roadmap.md#etapa-1--fundação-do-monorepo).
2. Seguir com a EI-019 em [`tasks.md`](./specs/002-monorepo-e-ci/tasks.md), com `executar-feature`.

### Preparação para a Etapa 1

Conferido em 2026-12-29:

| Item | Situação |
|------|----------|
| Git e `gh` | Disponíveis e autenticados; repositórios legados limpos e iguais ao remoto |
| Node.js | v26.15.1 (LTS) ativo no nvm-windows |
| pnpm | 12.31.0 instalado |
| Docker e WSL | Docker Desktop 4.103.0 com WSL 2 funcionando |
| Fluxo de branches | Decidido no [ADR-0017](./adr/0017-branches-curtas-pr-ci-obrigatorio.md); skills já ajustadas |

### Pendências que não bloqueiam

- Conferir baixa e lista de compras no celular (EI-007). Conta e entrada por foto já funcionaram em produção.
- Decidir se vale um ping em `/health` para manter a API acordada.
- Religar o e-mail quando houver domínio próprio.

## Histórico de etapas

| Etapa | Início | Fim | Specs |
|-------|--------|-----|-------|
| 0 | 2026-11-12 | 2026-12-29 | [001](./specs/001-custo-zero-legado/spec.md) |
| 1 | 2026-12-29 | — | [002](./specs/002-monorepo-e-ci/spec.md) |
