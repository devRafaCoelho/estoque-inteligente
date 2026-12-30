# 05 — Roadmap da reestruturação

Cada etapa tem objetivo, entregas, conceitos praticados e critério de pronto. Antes de executar uma etapa, ela vira uma ou mais specs (`especificar-feature`); as "specs sugeridas" são o ponto de partida, não uma lista fechada.

**Princípios do roadmap**

- O app continua **usável em casa** durante toda a reestruturação.
- Cada conceito entra onde resolve um problema real; o motivo fica no `design.md` ou em ADR.
- O agente implementa as tasks e registra onde cada conceito foi aplicado. Ver [06-aprendizado.md](./06-aprendizado.md).
- Uma etapa só começa quando a anterior estiver pronta (exceto onde indicado).

Material de estudo citado como `<arquivo> §<seção>`, relativo à pasta local indicada em `.study-material.local` (fora do git).

## Visão geral

| Etapa | Nome | Conceitos principais |
|-------|------|----------------------|
| 0 | App atual no ar com custo zero | Ambientes, variáveis, migração de dados |
| 1 | Fundação do monorepo | Monorepo, CI, Docker Compose, lint de arquitetura |
| 2 | API Nest: esqueleto, transversais e Strangler Fig | DI/SOLID, RFC 9457, logs estruturados, Prisma, Docker multi-stage |
| 3 | Módulos em camadas: conta, casa, catálogo | Camadas, Strategy, paginação, índices, autorização |
| 4 | Núcleo do estoque: entrada e baixa | Hexagonal, DDD, idempotência, concorrência, triggers |
| 5 | Eventos e leitura: lista, financeiro, painel | Eventos de domínio, outbox, CQRS, views |
| 6 | Notificações e assistente; desligar o legado | Hexagonal de saída, rate limit, endpoints internos |
| 7 | Web em TypeScript com contratos | Tipos, contratos, camada de plataforma |
| 8 | Observabilidade completa | OpenTelemetry, métricas de negócio, SLO, alertas |
| 9 | AWS: agendamento, filas e segredos | EventBridge, Lambda, SQS/DLQ, SSM, IAM, IaC |
| 10 | App Android com Capacitor | Plugins nativos, push FCM, login nativo |
| 11 | Offline parcial (opcional) | Cache, fila local, sincronização idempotente |
| Lab | Kubernetes local (opcional) | Objetos do K8s, probes, troubleshooting |
| 12 | Redesign do app | Shell de app, navegação de polegar, fluxo centrado na nota e no produto |

---

## Etapa 0 — App atual no ar com custo zero

**Objetivo:** usar a versão legada em casa todos os dias, sem pagar nada, enquanto o resto acontece.

**Entregas**
- Banco migrado do Render para o Neon (`pg_dump | psql`) ou recriado com `database.sql`.
- API legada no Render free; web na Vercel apontando para ela.
- Foto do cupom processada **em memória** (`multer.memoryStorage`), sem gravar em disco; `media_url` deixa de ser preenchido.
- `/health` sem consulta ao banco.

**Conceitos:** ambientes e variáveis de ambiente; regra de produto aplicada no código (ADR-0009).
**Pronto quando:** login, entrada por foto e baixa funcionam no celular usando Neon + Render free; nenhuma imagem em `uploads/`.
**Specs sugeridas:** `001-custo-zero-legado`.
**Situação:** encerrada em 2026-12-29. Conta e entrada por foto funcionaram em produção; baixa e lista foram conferidas no mesmo dia em produção, pelo Chrome do computador, a pedido do usuário (EI-007).

## Etapa 1 — Fundação do monorepo

**Objetivo:** ter a estrutura onde todo o resto vai nascer, com qualidade verificada automaticamente desde o início.

**Entregas**
- Preparação da máquina: pnpm, Node LTS e Docker (com WSL).
- Repositório único com pnpm workspaces: `apps/web` (client legado movido), `legacy/api` (API legada movida), `apps/api` (vazio), `packages/contracts`, `packages/config`, `infra/` (vazio).
- TypeScript base `strict`, ESLint, Prettier, Conventional Commits.
- `docker-compose.yml` com Postgres local + script de carga do schema.
- Script `pnpm verify` (typecheck, lint, lint de arquitetura com dependency-cruiser, testes).
- GitHub Actions rodando `pnpm verify` e build em todo PR e em todo push na `main`.
- Fluxo de branches curtas ([ADR-0017](./adr/0017-branches-curtas-pr-ci-obrigatorio.md)): `main` protegida, exigindo PR e CI verde, sem aprovação de outra pessoa; branch apagada depois do merge.
- Skills `planejar-feature` e `executar-feature` com uma branch e um PR por task ou pequeno grupo de tasks (já ajustadas em 2026-12-29).
- Deploys (Render, Vercel) apontando para o novo repositório; no Render, deploy automático só depois que o CI passar. A spec define como o preview da Vercel se comporta sem API própria.

**Conceitos:** Docker Compose (`05-docker-kubernetes.md` §4); monolito modular e fronteiras (`04-arquitetura.md` §7); qualidade automatizada (`04-arquitetura.md` §8, "como garantir código limpo num time"); branches curtas e integração contínua (trunk-based development).
**Pronto quando:** `pnpm verify` passa local e no CI; um PR com CI falhando não chega à produção; o app em produção pessoal continua funcionando a partir do novo repositório.
**Specs sugeridas:** [`002-monorepo-e-ci`](./specs/002-monorepo-e-ci/spec.md).
**Situação:** encerrada em 2026-12-29. A pedido do usuário, as tasks `pair` foram executadas pelo agente.

## Etapa 2 — API Nest: esqueleto, transversais e Strangler Fig

**Objetivo:** a API Nest em produção como porta de entrada, ainda sem módulos de negócio, delegando tudo ao legado.

**Entregas**
- App Nest com configuração validada (Zod), módulos `shared/*`.
- Prisma: `db pull`, migration baseline, trigger `set_updated_at`, seed dos catálogos.
- Filtro global de erros RFC 9457; logger pino com id de correlação; `/health`; OpenAPI em `/api/docs`.
- Guard de autenticação JWT compatível com os tokens do legado.
- Express legado montado como fallback no mesmo processo (spike primeiro: validar body parser, multipart e CORS).
- Dockerfile multi-stage, usuário não root, desligamento gracioso; deploy no Render.

**Conceitos:** SOLID e inversão de dependência com DI do Nest (`04-arquitetura.md` §2); camadas (`04-arquitetura.md` §3); erros RFC 9457 (`06-api-rest.md` §5); logs estruturados e correlation id (`08-observabilidade.md` §2); ORM, migrations e triggers (`07-banco-de-dados.md` §3–4); Dockerfile multi-stage e graceful shutdown (`05-docker-kubernetes.md` §2); Strangler Fig (Martin Fowler).
**Pronto quando:** em produção pessoal todas as requisições passam pelo Nest; o app funciona igual; erros saem no formato RFC 9457 nas rotas do Nest.
**Specs sugeridas:** [`003-api-nest-esqueleto`](./specs/003-api-nest-esqueleto/spec.md), [`004-strangler-fig`](./specs/004-strangler-fig/spec.md).
**Situação:** encerrada em 2026-12-29. A pedido do usuário, as tasks `pair` foram executadas pelo agente.

## Etapa 3 — Módulos em camadas: conta, casa, catálogo

**Objetivo:** migrar os módulos mais simples, praticando o estilo em camadas e as convenções da API.

**Entregas**
- `account` (cadastro, login, Google, reset, perfil, preferências) com provedores OAuth via Strategy. O envio de e-mail fica atrás de uma interface, com implementação que não envia enquanto não houver domínio ([ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md)).
- `household` (casa, membros, convites) e o `HouseholdScope` reutilizável.
- `catalog` (produtos, aliases, categorias, unidades, UFs), busca com `pg_trgm`, paginação por cursor.
- Contratos em `packages/contracts` para tudo que foi migrado; testes de contrato.
- Rotas correspondentes removidas do fallback legado.

**Conceitos:** camadas e quando não usar hexagonal (`04-arquitetura.md` §3–4); Strategy (`04-arquitetura.md` §2 O/C, §7); recursos, status e paginação (`06-api-rest.md` §2, §4, §6); segurança e autenticação (`06-api-rest.md` §8); índices (`07-banco-de-dados.md` §5).
**Pronto quando:** essas rotas atendidas só pelo Nest, com contratos e testes; o web legado funciona sem mudança.
**Specs sugeridas:** [`005-modulo-account`](./specs/005-modulo-account/spec.md), [`006-modulo-household`](./specs/006-modulo-household/spec.md), [`007-modulo-catalog`](./specs/007-modulo-catalog/spec.md).
**Situação:** encerrada em 2026-12-29. O login real com Google em produção foi conferido no mesmo dia (EI-075).

## Etapa 4 — Núcleo do estoque: entrada e baixa

**Objetivo:** reescrever o coração do app com o estilo que ele merece.

**Entregas**
- Módulo `inventory` hexagonal: agregado `Intake` (draft → confirmed/cancelled), `StockOut`, VOs `Quantity` e `Money`.
- Portas `ReceiptParser` (Gemini, heurístico), `TextParser`, `NfCollector` (um adapter por UF + factory), `IntakeRepository`, `ProductMatcher`.
- Confirmação com `Idempotency-Key` e tabela `idempotency_keys`.
- Correção do lost update no saldo (atualização atômica) com teste de concorrência.
- Trigger de auditoria do saldo; remoção de `media_url`.
- Estimativa de consumo e quantidade sugerida no domínio, com testes unitários.

**Conceitos:** hexagonal (`04-arquitetura.md` §4); DDD — agregado, VO, linguagem ubíqua (`04-arquitetura.md` §7); Strategy/Factory (`04-arquitetura.md` §7); idempotência (`06-api-rest.md` §3); transações, isolamento e concorrência (`07-banco-de-dados.md` §5); triggers de auditoria (`07-banco-de-dados.md` §3).
**Pronto quando:** entrada (todas as origens) e baixa atendidas pelo Nest; domínio testado sem banco; confirmar duas vezes não duplica estoque; duas baixas simultâneas resultam no saldo correto.
**Specs sugeridas:** [`008-dominio-inventory`](./specs/008-dominio-inventory/spec.md), [`009-entrada-texto-foto-nf`](./specs/009-entrada-texto-foto-nf/spec.md), [`010-baixa`](./specs/010-baixa/spec.md), [`011-confirmacao-idempotente`](./specs/011-confirmacao-idempotente/spec.md).

**Situação:** encerrada em 2026-12-29. `Idempotency-Key` ficou opcional e os atalhos de baixa continuaram até a Etapa 7.

## Etapa 5 — Eventos e leitura: lista, financeiro, painel

**Objetivo:** desacoplar os efeitos da confirmação e separar leitura de escrita onde faz sentido.

**Entregas**
- `outbox_events` + worker dentro da API + `processed_events` (consumidor idempotente).
- Eventos `IntakeConfirmed` e `StockOutConfirmed`.
- `finance` cria compras a partir do evento; leitura por views (gastos por mês/categoria, tendências).
- `shopping` atualiza a lista a partir dos eventos; regras de sugestão como Strategy; compartilhamento por link.
- `dashboard` só com consultas.

**Conceitos:** arquitetura orientada a eventos e outbox (`04-arquitetura.md` §7, `07-banco-de-dados.md` §3); CQRS níveis 1–2 (`04-arquitetura.md` §5); views (`07-banco-de-dados.md` §1); N+1 (`07-banco-de-dados.md` §4).
**Pronto quando:** `inventory` não importa `finance` nem `shopping`; derrubar o worker e reiniciar não perde nem duplica efeitos; painel e financeiro vêm de consultas dedicadas.
**Specs sugeridas:** [`012-outbox`](./specs/012-outbox/spec.md), [`013-modulo-finance`](./specs/013-modulo-finance/spec.md), [`014-modulo-shopping`](./specs/014-modulo-shopping/spec.md), [`015-dashboard-cqrs`](./specs/015-dashboard-cqrs/spec.md).

**Situação:** encerrada em 2026-12-29. O painel reavalia alertas antes da leitura ([ADR-0029](./adr/0029-consultas-de-leitura-entre-contextos.md)).

## Etapa 6 — Notificações e assistente; desligar o legado

**Objetivo:** migrar o que falta e remover a API legada.

**Entregas**
- `notifications` hexagonal de saída: porta `NotificationChannel` com adapters in-app, Web Push e e-mail; monitor de estoque, nudges e digest. Se ainda não houver domínio, o adapter de e-mail só registra a prévia ([ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md)).
- Jobs expostos em `/internal/jobs/*` com segredo; disparados temporariamente por GitHub Actions (cron).
- `assistant`: porta `LlmProvider`, ferramentas que chamam casos de uso públicos dos módulos; porta `RateLimiter` (memória).
- Remoção de `legacy/api` e do fallback.

**Conceitos:** hexagonal de saída e Adapter (`04-arquitetura.md` §4, §7); segurança de endpoints internos e rate limit (`06-api-rest.md` §8).
**Pronto quando:** nenhuma rota no legado; pasta `legacy/` removida; alertas e digest funcionando por agendamento.
**Specs sugeridas:** [`016-modulo-notifications`](./specs/016-modulo-notifications/spec.md), [`017-modulo-assistant`](./specs/017-modulo-assistant/spec.md), [`018-desligar-legado`](./specs/018-desligar-legado/spec.md).

**Situação:** encerrada em 2026-12-29. Os jobs são agendados pelo GitHub Actions com OIDC (validados em produção), e a leitura continua reavaliando alertas ([ADR-0030](./adr/0030-gatilhos-e-agendamento-dos-alertas.md)).

## Etapa 7 — Web em TypeScript com contratos

**Objetivo:** tipar o front e ligá-lo ao contrato da API. (Pode começar em paralelo à Etapa 4, desde que por feature já migrada na API.)

**Entregas**
- Conversão gradual de `.jsx/.js` para `.tsx/.ts` (feature por feature), `strict` ao final.
- Cliente HTTP tipado com os schemas de `packages/contracts`; formulários com `zodResolver` (substitui Yup).
- Estrutura `app/ features/ shared/ platform/`; camada `platform/` com implementações web.
- Tratamento de erros RFC 9457 na UI; Sentry no web.

**Conceitos:** tipos e contratos compartilhados; observabilidade no front (`08-observabilidade.md` §12); Adapter na camada de plataforma (`04-arquitetura.md` §7).
**Pronto quando:** nenhum `.js/.jsx` em `apps/web/src`; `tsc --noEmit` limpo; toda chamada à API usa o cliente tipado.
**Specs sugeridas:** [`019-web-typescript-base`](./specs/019-web-typescript-base/spec.md), [`020-web-platform-layer`](./specs/020-web-platform-layer/spec.md), [`021-web-conversao-das-features`](./specs/021-web-conversao-das-features/spec.md), [`022-fim-das-excecoes-da-migracao`](./specs/022-fim-das-excecoes-da-migracao/spec.md).

**Situação:** encerrada em 2026-12-29. As features foram convertidas juntas, as exceções da migração saíram da API ([ADR-0032](./adr/0032-encerramento-das-excecoes-da-migracao.md)) e o Sentry do web aguarda um DSN.

## Etapa 8 — Observabilidade completa

**Objetivo:** saber o que acontece no app sem abrir o código.

**Entregas**
- OpenTelemetry na API (HTTP, Prisma, chamadas à IA) exportando para o Grafana Cloud.
- Métricas técnicas (latência p95, erros) e de negócio (entradas por origem, **taxa de correção no preview**, falhas de parse por UF).
- Painel no Grafana; SLOs simples (ex.: p95 de `confirm` < 500 ms; parse por foto com sucesso > 90 %) e alertas por e-mail.
- Sentry na API, ligado ao trace id.

**Conceitos:** os três pilares, OTel, Grafana, SLI/SLO/alertas (`08-observabilidade.md` §2–5, §8, §10–11).
**Pronto quando:** dado um erro do usuário, é possível achar o trace completo (API → banco → IA) e o log correspondente pelo id de correlação.

**Specs:** [`023-opentelemetry`](./specs/023-opentelemetry/spec.md), [`024-metricas-e-slos`](./specs/024-metricas-e-slos/spec.md).

**Situação:** encerrada em 2026-12-29. O fluxo foi validado no Grafana local; em produção, a exportação aguarda as contas e as credenciais ([ADR-0033](./adr/0033-telemetria-explicita-e-opcional.md)).

## Etapa 9 — AWS: agendamento, filas e segredos

**Objetivo:** praticar AWS serverless resolvendo problemas reais, sem custo.

**Entregas**
- Conta com Budgets (US$ 1), MFA e usuário IAM; app CDK em `infra/`.
- EventBridge Scheduler → Lambda → `/internal/jobs/*` (substitui o cron do GitHub Actions).
- SQS + DLQ para o fan-out do digest (uma mensagem por usuário, worker idempotente).
- Segredos da API no SSM Parameter Store.
- Opcional: parse assíncrono da foto (S3 transitório com expiração de 1 dia → SQS → worker) com status consultável pelo app.

**Conceitos:** IAM e menor privilégio (`01-aws.md` §1); SQS, SNS, EventBridge e quando usar cada um (`01-aws.md` §4, §9.8–9.11); Lambda (`01-aws.md` §9.4); SSM e IaC (`01-aws.md` §6, §9.7); S3 e ciclo de vida (`01-aws.md` §9.5); CloudWatch (`01-aws.md` §9.12).
**Pronto quando:** jobs rodam sozinhos pela AWS; mensagem com falha vai para a DLQ e pode ser reprocessada; fatura do mês = US$ 0.

**Specs:** [`025-aws-base-cdk`](./specs/025-aws-base-cdk/spec.md), [`026-agendamento-e-fila-digest`](./specs/026-agendamento-e-fila-digest/spec.md), [`027-segredos-ssm`](./specs/027-segredos-ssm/spec.md).

**Situação:** código concluído em 2026-12-29 e ensaiado com SQS emulado. O deploy real, a execução pela AWS e a conferência da fatura aguardam uma conta AWS. O parse assíncrono da foto ficou de fora ([ADR-0034](./adr/0034-aws-agendamento-fila-e-segredos.md)).

## Etapa 10 — App Android com Capacitor

**Objetivo:** o app instalado no celular, com recursos nativos.

**Entregas**
- Capacitor em `apps/web` com bundle local; projeto `android/`.
- Implementações nativas da camada `platform/`: storage (Preferences), câmera e leitura de QR, voz, login Google nativo.
- Push nativo via FCM: novo adapter `FcmChannel` em `notifications`.
- APK instalado no celular.

**Conceitos:** Adapter e inversão de dependência aplicados ao front; diferenças web × nativo.
**Pronto quando:** fluxos de login, entrada por foto/QR, baixa por voz e recebimento de push funcionam no Android.

**Specs:** [`028-capacitor-android`](./specs/028-capacitor-android/spec.md), [`029-push-fcm`](./specs/029-push-fcm/spec.md).

**Situação:** código concluído em 2026-12-29 e validado num emulador ([ADR-0035](./adr/0035-app-android-e-push-fcm.md)). A instalação no celular, o login Google completo e a entrega real de push aguardam configuração externa.

## Etapa 11 — Offline parcial (opcional)

**Objetivo:** consultar a lista e registrar baixa no mercado sem sinal.

**Entregas:** cache de leitura (produtos, lista ativa); fila local de baixas confirmadas; sincronização usando `Idempotency-Key` (já existente desde a Etapa 4); aviso de "offline" na UI.
**Conceitos:** idempotência na prática (`06-api-rest.md` §3); cache HTTP (`06-api-rest.md` §9).
**Pronto quando:** baixa registrada offline sincroniza exatamente uma vez ao voltar a conexão.

**Specs:** [`030-offline-parcial`](./specs/030-offline-parcial/spec.md).

**Situação:** concluída em 2026-12-29 ([ADR-0036](./adr/0036-offline-parcial-no-cliente.md)).

## Laboratório — Kubernetes local (opcional)

Fora do caminho de produção ([ADR-0014](./adr/0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md)). Depois da Etapa 2: subir a imagem da API num cluster `k3d`/`kind` com Deployment, Service, ConfigMap, Secret e probes de liveness/readiness; simular `CrashLoopBackOff` e `ImagePullBackOff` e diagnosticar (`05-docker-kubernetes.md` §5).

**Specs:** [`031-laboratorio-kubernetes`](./specs/031-laboratorio-kubernetes/spec.md).

**Situação:** preparado e validado em 2026-12-29 ([roteiro](../labs/kubernetes/README.md)).

## Etapa 12 — Redesign do app

**Objetivo:** o web e o Android parecerem um app de casa. A compra pela nota vira o caminho principal; o produto vira o lugar de usar e repor; o formulário fica secundário.

**Entregas**
- Shell com pílula flutuante no toque e sidebar no desktop ([ADR-0037](./adr/0037-shell-de-app-nav-flutuante-e-sidebar.md)).
- Mapa de navegação sem abas de Entrada e Baixa ([ADR-0038](./adr/0038-navegacao-centrada-no-produto-e-na-nota.md)).
- Início com ação Comprar e o que está acabando.
- Página do produto como hub (Usei, Acabou, Comprei mais).
- Fluxo Comprar abrindo no QR/foto da nota, com texto e formulário secundários.
- Lista, financeiro, chat, alertas e conta no mesmo visual.
- Tema escuro, Comic Neue nos títulos, Nunito no texto, fundo em degradê verde e botões sociais só com ícone no toque ([ADR-0039](./adr/0039-tema-escuro-tipografia-e-fundo-verde.md)).
- Login com título convidativo, logo centralizado e entrada suave; título em duas frases centralizadas; mais espaço entre o apoio e os botões sociais no login e no cadastro.
- Cadastro com título convidativo; páginas de endereço inexistente e de falha de tela no visual do app.
- Menus, listas de opção e dicas com superfície elevada, distinta do fundo da página.
- Header de toque opaco, mais escuro que o body, com o lockup da marca no lugar do título da rota.

**Conceitos:** Adapter na `platform/`; preview e idempotência nas escritas de estoque; qualidade automatizada nos critérios de viewport.
**Pronto quando:** no celular, a navegação é a pílula; Comprar abre a nota; o produto concentra uso e reposição; nenhuma escrita de estoque ocorre sem preview; as telas restantes seguem o mesmo visual.
**Specs:** [`032-base-visual-e-shell`](./specs/032-base-visual-e-shell/spec.md), [`033-inicio-e-mapa-de-navegacao`](./specs/033-inicio-e-mapa-de-navegacao/spec.md), [`034-hub-do-produto`](./specs/034-hub-do-produto/spec.md), [`035-fluxo-de-compra-pela-nota`](./specs/035-fluxo-de-compra-pela-nota/spec.md), [`036-telas-restantes-no-visual-de-app`](./specs/036-telas-restantes-no-visual-de-app/spec.md), [`037-tema-escuro-e-tipografia`](./specs/037-tema-escuro-e-tipografia/spec.md), [`038-login-convidativo`](./specs/038-login-convidativo/spec.md), [`039-cadastro-convidativo-e-paginas-de-status`](./specs/039-cadastro-convidativo-e-paginas-de-status/spec.md), [`040-login-em-duas-frases`](./specs/040-login-em-duas-frases/spec.md), [`041-espaco-entre-apoio-e-botoes-sociais`](./specs/041-espaco-entre-apoio-e-botoes-sociais/spec.md), [`042-overlays-com-elevacao`](./specs/042-overlays-com-elevacao/spec.md), [`043-header-opaco-com-marca`](./specs/043-header-opaco-com-marca/spec.md).
**Situação:** concluída em 2026-12-30.
