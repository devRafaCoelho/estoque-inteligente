# 06 — Aprendizado

O projeto serve para estudar arquitetura, banco, API, cloud e observabilidade num sistema real e usado. Este documento define **como** o aprendizado acontece e **onde** cada conceito aparece.

Material de estudo: pasta local indicada em `.study-material.local`, na raiz do workspace (fora do git).

## Como funciona

1. Cada etapa do [roadmap](./05-roadmap.md) vira specs (`especificar-feature`). O `design.md` lista os **conceitos aplicados** e justifica a escolha de estilo — inclusive por que não usar a opção mais complexa.
2. O plano (`planejar-feature`) liga cada conceito do design a pelo menos uma task.
3. O agente escreve todo o código ([ADR-0024](./adr/0024-agente-escreve-todo-o-codigo.md)). Na execução (`executar-feature`), registra no campo **Aprendizado** do card onde o conceito aparece e por que foi aplicado assim. Você revisa o resultado.
4. Decisões viram **ADRs** — o melhor material para explicar escolhas numa entrevista.

**Verificação automática** (typecheck, lint, lint de arquitetura e testes via `pnpm verify`) é a forma objetiva de saber se a task está pronta.

## Como estudar cada etapa

1. Antes de começar, ler as seções do material citadas na etapa.
2. Depois da implementação, ler o código indicado nos cards e relacioná-lo ao conceito.
3. Ao final, responder em voz alta as "perguntas prováveis" do material usando o **próprio projeto** como exemplo.
4. Ler os ADRs da etapa e conseguir explicar cada um em 30 segundos (contexto → decisão → custo aceito).

## Mapa de conceitos

| Conceito | Material | Onde se aplica | Etapa |
|----------|----------|----------------|-------|
| Clean Code, SOLID | `04-arquitetura.md` §1–2 | Todo o código; DI do Nest | 2+ |
| Camadas / Clean Architecture | `04-arquitetura.md` §3 | `account`, `household`, `catalog` | 3 |
| Hexagonal (portas e adapters) | `04-arquitetura.md` §4 | `inventory`, `notifications`, `assistant` | 4, 6 |
| Strategy, Factory, Adapter | `04-arquitetura.md` §2, §7 | Provedores OAuth, leitores de NF por UF, regras da lista, canais de notificação, `platform/` no web | 3–7, 10 |
| DDD (agregado, VO, linguagem ubíqua) | `04-arquitetura.md` §7 | Agregado `Intake`; VOs `Quantity`, `Money`; glossário em [01-produto.md](./01-produto.md) | 4 |
| Monolito modular | `04-arquitetura.md` §7 | Organização da API; lint de fronteiras | 1–2 |
| Eventos de domínio + Outbox | `04-arquitetura.md` §7; `07-banco-de-dados.md` §3 | `IntakeConfirmed` → financeiro e lista | 5 |
| CQRS | `04-arquitetura.md` §5 | `dashboard`, leitura do `finance` | 5 |
| BFF | `04-arquitetura.md` §6 | Não usado (um cliente) — [ADR-0014](./adr/0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md) | — |
| Strangler Fig | Martin Fowler, "StranglerFigApplication" | Migração do Express para o Nest | 2–6 |
| REST: recursos, status, métodos | `06-api-rest.md` §1–4 | Todas as rotas | 3+ |
| Idempotência / `Idempotency-Key` | `06-api-rest.md` §3 | `confirm` de entrada e baixa; sync offline | 4, 11 |
| Erros RFC 9457 | `06-api-rest.md` §5 | Filtro global do Nest; tratamento no web | 2, 7 |
| Paginação, versionamento | `06-api-rest.md` §6–7 | Listagens por cursor; `/api/v2` só em quebra de contrato | 3 |
| Segurança, cache HTTP | `06-api-rest.md` §8–9 | JWT, escopo da casa, rate limit, endpoints internos; cache no offline | 3, 6, 11 |
| Views, triggers | `07-banco-de-dados.md` §1, §3 | Views do financeiro; `updated_at`; auditoria do saldo | 2, 4, 5 |
| ORM (Prisma), N+1, migrations | `07-banco-de-dados.md` §4 | Repositórios; baseline e expand/contract | 2+ |
| Transações, concorrência, índices | `07-banco-de-dados.md` §5 | Lost update no saldo; confirmação; `pg_trgm` | 3, 4 |
| Qualidade automatizada (lint, CI, revisão) | `04-arquitetura.md` §8 | `pnpm verify` e GitHub Actions | 1 |
| Branches curtas e integração contínua | trunkbaseddevelopment.com; Martin Fowler, "Continuous Integration" | Fluxo de PR — [ADR-0017](./adr/0017-branches-curtas-pr-ci-obrigatorio.md) | 1 |
| Docker multi-stage, Compose, graceful shutdown | `05-docker-kubernetes.md` §2, §4 | Imagem da API; ambiente local | 1, 2 |
| Kubernetes | `05-docker-kubernetes.md` §5 | Só laboratório local (`labs/kubernetes/`) | Lab |
| IAM, S3 | `01-aws.md` §1, §3, §9.5 | Menor privilégio; bucket transitório (opcional) | 9 |
| SQS, SNS, EventBridge | `01-aws.md` §4, §9.8–9.11 | Agendamento; fila do digest com DLQ | 9 |
| Lambda | `01-aws.md` §9.4 | Disparo de jobs; consumidor da fila | 9 |
| SSM, IaC (CDK) | `01-aws.md` §6, §9.7 | Segredos; `infra/` | 9 |
| CloudWatch | `01-aws.md` §9.12 | Logs das Lambdas (retenção de 7 dias) | 9 |
| Logs estruturados, correlation id | `08-observabilidade.md` §2 | pino na API | 2 |
| Métricas (técnicas e de negócio) | `08-observabilidade.md` §3 | Taxa de correção no preview | 8 |
| Traces, OpenTelemetry | `08-observabilidade.md` §4–5 | API → banco → IA no Grafana Cloud | 8 |
| SLI, SLO, alertas | `08-observabilidade.md` §10 | p95 do `confirm`; sucesso do parse | 8 |
| Observabilidade no front | `08-observabilidade.md` §12 | Sentry no web | 7 |
| GraphQL | `03-graphql.md` | Não usado — [ADR-0014](./adr/0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md) | — |
| Shopify | `02-shopify.md` | Sem relação com o projeto | — |

Ao citar um conceito num design ou card, usar o formato `<Conceito> — <arquivo> §<seção>`.

## Registro de aprendizado

Ao concluir uma etapa, adicionar uma linha (detalhes ficam nos cards com conceito).

| Etapa | Conceitos praticados | O que ficou difícil | Revisar |
|-------|----------------------|---------------------|---------|
| 0 | Ambientes e variáveis de ambiente; Neon com branches; regra de produto no código. Todas as tasks foram em modo `agente` | O Render Free bloqueia SMTP; o `psql` no Windows falhou com `sslmode=verify-full`; preencher segredo em painel por automação expôs uma senha, que foi trocada | Limites dos planos gratuitos antes de depender deles |
| 1 | Nenhuma prática direta: a pedido do usuário, o agente fez as tasks `pair` (lint de arquitetura, Docker Compose, CI e proteção da `main`) | Importar os lockfiles do npm para o workspace; dependências não declaradas no legado; isolar os testes legados do `.env` local | Docker Compose (`05-docker-kubernetes.md` §4), fronteiras e qualidade automatizada (`04-arquitetura.md` §7–8) e trunk-based development, usando `docker-compose.yml`, `.dependency-cruiser.cjs` e `.github/workflows/ci.yml` como exemplo |
| 2 | Nenhuma prática direta: a pedido do usuário, o agente fez as tasks `pair` (Nest, erros, logs, Prisma, despachante, Docker e desligamento) | Índice parcial no Prisma; extrair as rotas do Nest sem a rota curinga dos middlewares; a troca de runtime no Render não pede o Dockerfile Path e apaga os Build Filters | DI e camadas (`04-arquitetura.md` §2–3), RFC 9457 (`06-api-rest.md` §5), migrations (`07-banco-de-dados.md` §4) e Docker (`05-docker-kubernetes.md` §2), usando `apps/api/src/shared/` e `apps/api/Dockerfile` como exemplo |
| 3 | Camadas, Strategy no OAuth, inversão de dependência entre módulos, recursos e status, autorização por objeto, paginação por cursor, transações e índices de trigramas. O agente implementou tudo ([ADR-0024](./adr/0024-agente-escreve-todo-o-codigo.md)) | Efeitos em contextos que ainda estão no legado ([ADR-0022](./adr/0022-efeitos-entre-contextos-antes-do-outbox.md)); manter o contrato do web legado, com paginação opcional e saldo no cadastro ([ADR-0023](./adr/0023-saldo-no-cadastro-de-produto-durante-a-migracao.md)); a igualdade insensível do Prisma trata `_` como curinga; prazos de transação curtos para o Neon acordando | Camadas e Strategy (`04-arquitetura.md` §2–3, §7), REST, paginação e segurança (`06-api-rest.md` §2, §4, §6, §8) e índices e concorrência (`07-banco-de-dados.md` §5), usando `apps/api/src/modules/`, `shared/household-scope/` e `shared/pagination/` como exemplo |
| 4 | Arquitetura hexagonal, DDD (agregados, value objects e eventos), Strategy e Factory nos leitores de nota, idempotência, concorrência com locks, trigger de auditoria e expand/contract. O agente implementou tudo | Dividir `products` entre catálogo e estoque sem ciclo de dependência ([ADR-0025](./adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)); manter atalhos e chave opcional por causa do web legado ([ADR-0026](./adr/0026-atalhos-de-baixa-durante-a-migracao.md), [ADR-0027](./adr/0027-idempotency-key-opcional-durante-a-migracao.md)); a exclusão de conta anonimiza, então a cascata não apaga as chaves; não há nota fiscal real para testar os leitores | Hexagonal e DDD (`04-arquitetura.md` §4, §7), idempotência (`06-api-rest.md` §3) e transações e concorrência (`07-banco-de-dados.md` §5), usando `apps/api/src/modules/inventory/` e `shared/idempotency/` como exemplo |
| 5 | Eventos de domínio, outbox transacional, consumidor idempotente, CQRS níveis 1 e 2, views, Strategy nas sugestões e gravação em lote. O agente implementou tudo | Entregar eventos sem manter o Neon acordado e preservar o campo `purchase` ([ADR-0028](./adr/0028-entrega-do-outbox-e-campo-purchase.md)); consultas que cruzam contextos e alertas que dependiam da abertura do painel ([ADR-0029](./adr/0029-consultas-de-leitura-entre-contextos.md)); o worker precisa parar antes de o legado fechar a conexão | Eventos e Strategy (`04-arquitetura.md` §7), CQRS (`04-arquitetura.md` §5) e views, outbox e N+1 (`07-banco-de-dados.md` §1, §3–4), usando `apps/api/src/shared/outbox/` e os módulos `finance`, `shopping` e `dashboard` como exemplo |
| 6 | Hexagonal de saída, Adapter nos canais e no provedor de IA, rate limit, endpoints internos com OIDC e o fim do Strangler Fig. O agente implementou tudo | Um agendador espaçado não substitui a reavaliação na leitura ([ADR-0030](./adr/0030-gatilhos-e-agendamento-dos-alertas.md)); evitar ciclos entre `account`, `catalog` e `notifications`; preservar a cobertura dos testes que executavam o legado | Hexagonal e Adapter (`04-arquitetura.md` §4, §7) e segurança (`06-api-rest.md` §8), usando `apps/api/src/modules/notifications/`, `assistant/` e `shared/internal-jobs/` como exemplo |
| 7 | Tipos e contratos compartilhados, validação em tempo de execução, Adapter na camada de plataforma, observabilidade no front e encerramento de exceções de migração. O agente implementou tudo | O Vite 7 conflitava com o Vitest da API; publicar o web antes de quebrar o contrato da API ([ADR-0032](./adr/0032-encerramento-das-excecoes-da-migracao.md)); o limite diário da Vercel atrasou os deploys | Observabilidade no front (`08-observabilidade.md` §12), Adapter (`04-arquitetura.md` §7) e versionamento (`06-api-rest.md` §7), usando `apps/web/src/shared/api-client/`, `shared/monitoring/` e `platform/` como exemplo |
| 8 | Logs, métricas e traces correlacionados, OpenTelemetry, propagação de contexto pelo outbox, SLI/SLO e alertas como código. O agente implementou tudo | Instrumentação explícita em vez de automática ([ADR-0033](./adr/0033-telemetria-explicita-e-opcional.md)); `increase()` escondia o primeiro evento de cada série com pouco tráfego | OpenTelemetry e SLOs (`08-observabilidade.md` §5, §10–11), usando `apps/api/src/shared/telemetry/` e `observability/` como exemplo |
| 9 | IaC com CDK, IAM de menor privilégio, EventBridge Scheduler, Lambda, SQS com DLQ e SSM. O agente implementou tudo | Troca gradual do cron e segredos sincronizados do SSM para o Render ([ADR-0034](./adr/0034-aws-agendamento-fila-e-segredos.md)) | SQS, Lambda e IaC (`01-aws.md` §4, §9.4, §9.7), usando `infra/lib/` e `infra/functions/` como exemplo |
| 10 | Capacitor, adapters nativos no front, OAuth nativo e FCM. O agente implementou tudo | Capacitor 8, CORS fixo para o app e FCM em tabela própria ([ADR-0035](./adr/0035-app-android-e-push-fcm.md)) | Inversão de dependência e adapters (`04-arquitetura.md` §2, §4), usando `apps/web/src/platform/` como exemplo |
| 11 | Cache com prioridade para a rede, fila local de comandos e sincronização idempotente. O agente implementou tudo | Offline só no cliente, reaproveitando a `Idempotency-Key` da confirmação ([ADR-0036](./adr/0036-offline-parcial-no-cliente.md)) | Idempotência e cache (`06-api-rest.md` §3, §9), usando `apps/web/src/shared/offline/` como exemplo |
| Lab | Deployment, Service, ConfigMap, Secret, probes e diagnóstico de `CrashLoopBackOff` e `ImagePullBackOff`. O agente preparou o roteiro | `imagePullPolicy: Never` gera `ErrImageNeverPull`; reaplicar o manifesto não remove uma variável criada por `kubectl set env` | Kubernetes (`05-docker-kubernetes.md` §5), praticando com `labs/kubernetes/README.md` |
| 12 | Shell por largura e ponteiro, preview e idempotência nas escritas de estoque, qualidade automatizada nos critérios de viewport e tema escuro com contraste testado. O agente implementou tudo | O `pb` do layout perdia para o atalho `py` do MUI e a pílula cobria ações; o banco local estava sem migrations recentes e o `confirm` falhou até o `migrate deploy`; `primary.dark` como cor de texto ficou ilegível no cartão escuro; o clique automatizado no autocomplete da UF não gravava a opção até usar o `mousedown` que o MUI espera | Adapter (`04-arquitetura.md` §7), idempotência (`06-api-rest.md` §3), qualidade automatizada (`04-arquitetura.md` §8) e observabilidade no front (`08-observabilidade.md` §12), usando `apps/web/src/shared/lib/shellMode.ts`, `AppLayout.tsx`, `theme.ts`, `AuthSplitLayout.tsx`, `LoginPage.tsx`, `StatusPage.tsx` e `planRestock` como exemplo. A superfície `#143426` dos cartões coincidia com o fundo, e menus e listas precisaram de um verde mais claro com sombra própria |
