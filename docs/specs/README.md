# Specs

Cada feature ou parte de etapa do [roadmap](../05-roadmap.md) tem uma pasta `NNN-<slug>/` com:

| Arquivo | Criado por | Conteúdo |
|---------|-----------|----------|
| `spec.md` | `especificar-feature` | Problema, requisitos (RF), regras (RN), critérios de aceite (CA) em Dado/Quando/Então, fora de escopo |
| `design.md` | `especificar-feature` | Estilo arquitetural justificado, domínio, contratos, banco, testes, conceitos aplicados |
| `tasks.md` | `planejar-feature` | Cards `EI-NNN` com validação, conceito, resultado e aprendizado |

Status da spec: `rascunho` → `aprovada` → `em execução` → `concluída`.

Templates: `.cursor/skills/especificar-feature/references/templates.md` e `.cursor/skills/planejar-feature/references/card.md`.

## Índice

| Spec | Etapa | Status |
|------|-------|--------|
| [001 — App legado no ar com custo zero](./001-custo-zero-legado/spec.md) | 0 | concluída |
| [002 — Fundação do monorepo e CI](./002-monorepo-e-ci/spec.md) | 1 | concluída |
| [003 — Esqueleto da API Nest e migrations](./003-api-nest-esqueleto/spec.md) | 2 | concluída |
| [004 — Strangler Fig e deploy em container](./004-strangler-fig/spec.md) | 2 | concluída |
| [005 — Módulo de conta](./005-modulo-account/spec.md) | 3 | concluída |
| [006 — Módulo de casa e escopo de acesso](./006-modulo-household/spec.md) | 3 | concluída |
| [007 — Módulo de catálogo](./007-modulo-catalog/spec.md) | 3 | concluída |
| [008 — Domínio do estoque](./008-dominio-inventory/spec.md) | 4 | concluída |
| [009 — Entrada por texto, foto e nota fiscal](./009-entrada-texto-foto-nf/spec.md) | 4 | concluída |
| [010 — Baixa de estoque](./010-baixa/spec.md) | 4 | concluída |
| [011 — Confirmação idempotente](./011-confirmacao-idempotente/spec.md) | 4 | concluída |
| [012 — Outbox de eventos](./012-outbox/spec.md) | 5 | concluída |
| [013 — Módulo financeiro](./013-modulo-finance/spec.md) | 5 | concluída |
| [014 — Módulo da lista de compras](./014-modulo-shopping/spec.md) | 5 | concluída |
| [015 — Painel com consultas dedicadas](./015-dashboard-cqrs/spec.md) | 5 | concluída |
| [016 — Módulo de notificações](./016-modulo-notifications/spec.md) | 6 | concluída |
| [017 — Módulo do assistente](./017-modulo-assistant/spec.md) | 6 | concluída |
| [018 — Desligar a API legada](./018-desligar-legado/spec.md) | 6 | concluída |
| [019 — Base TypeScript do web](./019-web-typescript-base/spec.md) | 7 | concluída |
| [020 — Camada de plataforma do web](./020-web-platform-layer/spec.md) | 7 | concluída |
| [021 — Conversão das features do web](./021-web-conversao-das-features/spec.md) | 7 | concluída |
| [022 — Fim das exceções da migração](./022-fim-das-excecoes-da-migracao/spec.md) | 7 | concluída |
| [023 — Traces com OpenTelemetry e Sentry na API](./023-opentelemetry/spec.md) | 8 | concluída |
| [024 — Métricas, SLOs e operação do outbox](./024-metricas-e-slos/spec.md) | 8 | concluída |
| [025 — Base AWS em CDK com proteção de custo](./025-aws-base-cdk/spec.md) | 9 | concluída |
| [026 — Agendamento com EventBridge e fila do digest](./026-agendamento-e-fila-digest/spec.md) | 9 | concluída |
| [027 — Segredos da API no SSM Parameter Store](./027-segredos-ssm/spec.md) | 9 | concluída |
| [028 — App Android com Capacitor](./028-capacitor-android/spec.md) | 10 | concluída |
| [029 — Push nativo com FCM](./029-push-fcm/spec.md) | 10 | concluída |
| [030 — Offline parcial](./030-offline-parcial/spec.md) | 11 | concluída |
| [031 — Laboratório local de Kubernetes](./031-laboratorio-kubernetes/spec.md) | Lab | concluída |
| [032 — Base visual e shell do app](./032-base-visual-e-shell/spec.md) | 12 | concluída |
| [033 — Início e mapa de navegação](./033-inicio-e-mapa-de-navegacao/spec.md) | 12 | concluída |
| [034 — Hub do produto](./034-hub-do-produto/spec.md) | 12 | concluída |
| [035 — Fluxo de compra pela nota](./035-fluxo-de-compra-pela-nota/spec.md) | 12 | concluída |
| [036 — Telas restantes no visual de app](./036-telas-restantes-no-visual-de-app/spec.md) | 12 | concluída |
| [037 — Tema escuro e tipografia](./037-tema-escuro-e-tipografia/spec.md) | 12 | concluída |
| [038 — Login convidativo](./038-login-convidativo/spec.md) | 12 | concluída |
| [039 — Cadastro convidativo e páginas de status](./039-cadastro-convidativo-e-paginas-de-status/spec.md) | 12 | concluída |
| [040 — Login em duas frases](./040-login-em-duas-frases/spec.md) | 12 | concluída |
| [041 — Espaço entre o apoio e os botões sociais](./041-espaco-entre-apoio-e-botoes-sociais/spec.md) | 12 | concluída |
| [042 — Overlays com elevação](./042-overlays-com-elevacao/spec.md) | 12 | concluída |
| [043 — Header opaco com a marca](./043-header-opaco-com-marca/spec.md) | 12 | concluída |
