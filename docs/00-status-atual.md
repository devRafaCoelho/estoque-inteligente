# 00 — Status atual

**Atualizado em:** 2026-12-30
**Etapa atual:** 12 — Redesign do app, concluída. Specs [032](./specs/032-base-visual-e-shell/spec.md) a [043](./specs/043-header-opaco-com-marca/spec.md) concluídas. As etapas 0 a 11 e o laboratório também foram concluídos.

## O que existe hoje

| Peça | Pasta | Stack | Hospedagem |
|------|-------|-------|------------|
| API | `apps/api/` | NestJS 12, TypeScript, Prisma 7; atende todas as rotas: conta, casa e catálogo (módulos `account`, `household` e `catalog`); o módulo `inventory` cuida de todo o estoque: saldo, auditoria, entradas, notas fiscais e baixas; `finance`, `shopping` e `dashboard` atendem financeiro, lista e painel, com efeitos da confirmação entregues por outbox; `notifications` gera alertas e `assistant` atende o chat | [Render **Free**](https://estoque-inteligente-service-api.onrender.com/health), em Docker (dorme após inatividade) |
| Jobs | `.github/workflows/jobs.yml` | Monitor de estoque e digest, duas vezes por dia | GitHub Actions, chamando `/internal/jobs/*` |
| Banco | `apps/api/prisma/migrations/` | PostgreSQL 17 com migrations do Prisma | **Neon Free** (`production` e `dev`, Oregon); localmente, Docker Compose |
| Web app | `apps/web/` | React 18 + Vite 8, TypeScript, MUI, PWA; organizada por feature, com cliente HTTP tipado, camada `platform/` e uso parcial sem conexão | [Vercel](https://estoque-inteligente-client.vercel.app) |
| App Android | `apps/web/android/` | Capacitor 8 com o mesmo código do web | APK gerado localmente ([guia](../apps/web/ANDROID.md)) |
| Infra AWS | `infra/` | CDK: Scheduler, Lambda, SQS com DLQ e SSM | Pronta, aguardando conta AWS e deploy |
| Observabilidade | `observability/` | OpenTelemetry, painel e alertas do Grafana, Sentry | Local no Docker Compose; Grafana Cloud e Sentry aguardam contas |
| Laboratório Kubernetes | `labs/kubernetes/` | Manifestos para kind | Só local ([roteiro](../labs/kubernetes/README.md)) |
| Landing page | `estoque-inteligente-lading-page/` | HTML/CSS/JS estático | Vercel (fora do escopo e do monorepo) |

API, web, `docs/` e `.cursor/` vivem no monorepo pnpm [devRafaCoelho/estoque-inteligente](https://github.com/devRafaCoelho/estoque-inteligente). O [README](../README.md) explica como rodar o projeto. Os repositórios antigos da API e do web estão arquivados no GitHub.

A `main` só aceita mudanças por PR com CI verde. O Render publica depois que o CI passa, e a Vercel publica só a `main`. O banco de produção começou vazio em 2026-11-12. As URLs do Neon ficam em `~/.estoque-inteligente-secrets/`, fora do workspace.

### Funcionalidades

Login e cadastro (e-mail/senha, Google e botão Apple visível e inerte sem Client ID; no toque os botões sociais mostram só o ícone; títulos convidativos, login em duas frases centralizadas, logo centralizado, entrada suave e mais espaço entre o apoio e os botões sociais), páginas de endereço inexistente e de falha de tela no visual do app, tema escuro com Comic Neue nos títulos, Nunito no texto, fundo em degradê verde, header de toque opaco com o lockup da marca, e menus e listas de opção com superfície elevada, shell com pílula flutuante no toque e sidebar no desktop, início centrado em Comprar, hub do produto (Usei, Acabou, Comprei mais), entrada de compra (QR da NF-e em SP/MG/BA/RJ/PR, foto do cupom, texto, voz no navegador e manual) com preview obrigatório, baixa, lista de compras (com modo "paper", compartilhamento e estimativa de gasto), financeiro, chat com IA, alertas (in-app, Web Push, digest por e-mail), conta familiar e uso parcial sem conexão (consulta de produtos e lista, e registro de baixas). Detalhes em [01-produto.md](./01-produto.md).

### Problemas conhecidos que motivam a reestruturação

- ~~**Custo:** API e banco no Render só ficam ativos em plano pago.~~ Resolvido na Etapa 0 (Render Free + Neon Free).
- **E-mail desligado em produção:** o Render Free bloqueia SMTP, então boas-vindas, reset de senha, convite e digest não chegam por e-mail. O envio volta quando houver domínio próprio ([ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md)).
- ~~**Sem tipos:** API e web eram JavaScript.~~ Resolvido na Etapa 7 (TypeScript nos dois, com contratos em Zod).
- ~~**Sem migrations:** o schema vivia num único `database.sql`.~~ Resolvido na Etapa 2 (migrations do Prisma, aplicadas na subida do container).
- ~~**Cupom em disco:** a foto era gravada em `uploads/` e não era apagada após o parse.~~ Resolvido na Etapa 0 (processada só em memória).
- ~~**Acoplamento:** regras de negócio misturadas com SQL.~~ Resolvido na Etapa 6 (API legada removida).
- **Rate limit de IA em memória**, atrás da porta `RateLimiter`. Os jobs já rodam por agendamento desde a Etapa 6.
- ~~**Token em `sessionStorage`:** funciona no navegador, mas no app nativo exigiria login a cada abertura.~~ Resolvido na Etapa 10 (Preferences no Android).

## Próximos passos

1. Tratar as pendências abaixo.
2. Praticar o laboratório de Kubernetes ([roteiro](../labs/kubernetes/README.md)) e escolher o que vem depois em [07-futuro.md](./07-futuro.md).

### Pendências que não bloqueiam

- Instalar o APK no celular, criar o Client ID Android do Google e o projeto Firebase, e definir `FCM_SERVICE_ACCOUNT` no Render ([guia](../apps/web/ANDROID.md)).
- Criar a conta AWS, publicar `infra/` e definir `JOBS_SCHEDULER=aws` no GitHub ([guia](../infra/README.md)). Até lá, o cron do GitHub segue ativo.
- Criar as contas gratuitas no Grafana Cloud e no Sentry e definir `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS` e `SENTRY_DSN` no Render e `VITE_SENTRY_DSN` na Vercel ([guia](../observability/README.md)).
- Conferir a leitura de nota fiscal com uma nota real. Os leitores de `inventory` foram testados com páginas de exemplo sintéticas.
- Evitar o alerta de estoque zerado para um produto recém-criado enquanto o rascunho de entrada está aberto.
- Revisar duas mensagens herdadas: `fallback: 'photo'` encobre o motivo específico de falhas na nota fiscal, e uma falha em `propose_intake` mostra um cartão vazio no chat.
- **Deploys atrasados:** a Vercel atingiu o limite diário de deploys e grava falha nos commits, o que também segura o deploy automático do Render. A API da Etapa 6 já está no ar. Depois que o limite passar, conferir se o web e a API mais recentes foram publicados e, se preciso, disparar os deploys manualmente.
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
| 6 | 2026-12-29 | 2026-12-29 | [016](./specs/016-modulo-notifications/spec.md), [017](./specs/017-modulo-assistant/spec.md), [018](./specs/018-desligar-legado/spec.md) |
| 7 | 2026-12-29 | 2026-12-29 | [019](./specs/019-web-typescript-base/spec.md), [020](./specs/020-web-platform-layer/spec.md), [021](./specs/021-web-conversao-das-features/spec.md), [022](./specs/022-fim-das-excecoes-da-migracao/spec.md) |
| 8 | 2026-12-29 | 2026-12-29 | [023](./specs/023-opentelemetry/spec.md), [024](./specs/024-metricas-e-slos/spec.md) |
| 9 | 2026-12-29 | 2026-12-29 | [025](./specs/025-aws-base-cdk/spec.md), [026](./specs/026-agendamento-e-fila-digest/spec.md), [027](./specs/027-segredos-ssm/spec.md) |
| 10 | 2026-12-29 | 2026-12-29 | [028](./specs/028-capacitor-android/spec.md), [029](./specs/029-push-fcm/spec.md) |
| 11 | 2026-12-29 | 2026-12-29 | [030](./specs/030-offline-parcial/spec.md) |
| Lab | 2026-12-29 | 2026-12-29 | [031](./specs/031-laboratorio-kubernetes/spec.md) |
| 12 | 2026-12-30 | 2026-12-30 | [032](./specs/032-base-visual-e-shell/spec.md), [033](./specs/033-inicio-e-mapa-de-navegacao/spec.md), [034](./specs/034-hub-do-produto/spec.md), [035](./specs/035-fluxo-de-compra-pela-nota/spec.md), [036](./specs/036-telas-restantes-no-visual-de-app/spec.md), [037](./specs/037-tema-escuro-e-tipografia/spec.md), [038](./specs/038-login-convidativo/spec.md), [039](./specs/039-cadastro-convidativo-e-paginas-de-status/spec.md), [040](./specs/040-login-em-duas-frases/spec.md), [041](./specs/041-espaco-entre-apoio-e-botoes-sociais/spec.md), [042](./specs/042-overlays-com-elevacao/spec.md), [043](./specs/043-header-opaco-com-marca/spec.md) |
