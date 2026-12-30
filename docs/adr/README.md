# ADRs — Registros de decisão de arquitetura

Um ADR registra **uma** decisão: contexto, decisão, alternativas e consequências. Template em `.cursor/skills/especificar-feature/references/templates.md`.

**Regras:** ADR aceito não é editado (exceto correção de texto); mudar de ideia = novo ADR que **substitui** o anterior, atualizando o status do antigo para "substituída por ADR-XXXX".

| ADR | Decisão | Status |
|-----|---------|--------|
| [0001](./0001-registrar-decisoes-em-adr.md) | Registrar decisões de arquitetura em ADRs | aceita |
| [0002](./0002-reestruturacao-incremental-strangler-fig.md) | Reestruturar de forma incremental com Strangler Fig | aceita |
| [0003](./0003-monorepo-com-contratos-compartilhados.md) | Monorepo pnpm com contratos compartilhados em Zod | aceita |
| [0004](./0004-api-nestjs-monolito-modular.md) | API em NestJS + TypeScript como monolito modular | aceita |
| [0005](./0005-estilo-arquitetural-por-modulo.md) | Estilo arquitetural escolhido por módulo | aceita |
| [0006](./0006-web-react-vite-typescript-sem-next.md) | Web em React + Vite + TypeScript, sem Next.js | aceita |
| [0007](./0007-app-nativo-com-capacitor.md) | App nativo com Capacitor e bundle local, sem React Native | aceita |
| [0008](./0008-postgres-neon-prisma-migrations.md) | PostgreSQL no Neon com Prisma e migrations versionadas | aceita |
| [0009](./0009-imagem-do-cupom-nao-e-persistida.md) | A imagem do cupom não é persistida | aceita |
| [0010](./0010-eventos-de-dominio-com-outbox.md) | Efeitos entre módulos por eventos de domínio com outbox | aceita |
| [0011](./0011-hospedagem-custo-zero-uso-pessoal.md) | Hospedagem de custo zero enquanto o uso for pessoal | aceita |
| [0012](./0012-aws-serverless-always-free.md) | AWS serverless dentro do Always Free, com CDK e alarme de custo | aceita |
| [0013](./0013-observabilidade.md) | Observabilidade com pino, OpenTelemetry, Grafana Cloud e Sentry | aceita |
| [0014](./0014-fora-do-escopo-graphql-bff-k8s-microsservicos.md) | Sem GraphQL, BFF, microsserviços e Kubernetes em produção | aceita |
| [0015](./0015-idioma-codigo-ingles-docs-portugues.md) | Código em inglês, documentação em português | aceita |
| [0016](./0016-fluxo-spec-plano-execucao.md) | Fluxo spec → plano → execução com modos pair e agente | substituída por ADR-0024 |
| [0017](./0017-branches-curtas-pr-ci-obrigatorio.md) | Branches curtas com pull request e CI obrigatório | aceita |
| [0018](./0018-email-adiado-ate-dominio-proprio.md) | E-mail em produção adiado até existir domínio próprio (complementa o 0011) | aceita |
| [0019](./0019-validacao-zod-nativa-do-nest.md) | Validar e documentar com o suporte nativo do Nest a Standard Schema | aceita |
| [0020](./0020-erros-rfc-9457-compativeis-com-web-legado.md) | Erros RFC 9457 com campos de compatibilidade para o web legado | substituída por ADR-0032 |
| [0021](./0021-migrations-na-subida-do-container.md) | Aplicar migrations na subida do container (complementa o 0008) | aceita |
| [0022](./0022-efeitos-entre-contextos-antes-do-outbox.md) | Efeitos entre contextos antes do outbox (complementa o 0010) | aceita |
| [0023](./0023-saldo-no-cadastro-de-produto-durante-a-migracao.md) | Saldo no cadastro e na edição de produto enquanto o web legado existir | substituída por ADR-0032 |
| [0024](./0024-agente-escreve-todo-o-codigo.md) | O agente escreve todo o código no fluxo spec → plano → execução | aceita |
| [0025](./0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md) | Colunas de `products` divididas entre catálogo e estoque e efeitos da confirmação até o outbox (complementa o 0010 e o 0022) | aceita |
| [0026](./0026-atalhos-de-baixa-durante-a-migracao.md) | Atalhos de baixa imediata mantidos enquanto o web legado existir (complementa o 0023) | substituída por ADR-0032 |
| [0027](./0027-idempotency-key-opcional-durante-a-migracao.md) | `Idempotency-Key` opcional enquanto o web legado existir | substituída por ADR-0032 |
| [0028](./0028-entrega-do-outbox-e-campo-purchase.md) | Entrega do outbox sob demanda, `purchase` mantido e atalhos com evento (complementa o 0010, o 0025 e o 0026) | aceita |
| [0029](./0029-consultas-de-leitura-entre-contextos.md) | Consultas de leitura entre contextos e reavaliação de alertas antes do painel (complementa o 0005 e o 0022) | aceita |
| [0030](./0030-gatilhos-e-agendamento-dos-alertas.md) | Alertas por evento, agendamento e leitura, com jobs internos autenticados (complementa o 0022, o 0028 e o 0029) | aceita |
| [0031](./0031-organizacao-do-web-e-cliente-tipado.md) | Web organizado por feature e cliente HTTP que valida as respostas com Zod (complementa o 0003 e o 0006) | aceita |
| [0032](./0032-encerramento-das-excecoes-da-migracao.md) | Fim das exceções da migração: erros só RFC 9457, saldo só por rascunho e `Idempotency-Key` obrigatória (substitui 0020, 0023, 0026 e 0027) | aceita |
| [0033](./0033-telemetria-explicita-e-opcional.md) | Telemetria explícita e opcional, correlação pelo trace id e painel como código (complementa o 0013) | aceita |
| [0034](./0034-aws-agendamento-fila-e-segredos.md) | Agendamento e fila na AWS com troca gradual | aceita |
| [0035](./0035-app-android-e-push-fcm.md) | App Android com Capacitor 8 e push FCM | aceita |
| [0036](./0036-offline-parcial-no-cliente.md) | Offline parcial no cliente com fila idempotente | aceita |
| [0037](./0037-shell-de-app-nav-flutuante-e-sidebar.md) | Shell de app com navegação flutuante no toque e sidebar no desktop | aceita |
| [0038](./0038-navegacao-centrada-no-produto-e-na-nota.md) | Navegação centrada no produto e na leitura da nota | aceita |
| [0039](./0039-tema-escuro-tipografia-e-fundo-verde.md) | Tema escuro, Comic Neue nos títulos e fundo em degradê verde | aceita |
