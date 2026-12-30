# 04 — Ambientes e deploy

Objetivo: **custo zero** para uso pessoal ([ADR-0011](./adr/0011-hospedagem-custo-zero-uso-pessoal.md)). Este documento descreve o **estado alvo**; o que já está no ar aparece em [00-status-atual.md](./00-status-atual.md). Limites dos planos gratuitos mudam; conferir na página de cada serviço antes de depender deles.

## Ambientes

| Ambiente | API | Web | Banco | Para quê |
|----------|-----|-----|-------|----------|
| Local | `pnpm dev` (porta 3001) | `pnpm dev` (porta 5173) | Postgres no `docker compose` | Desenvolvimento e testes |
| CI | `pnpm test:e2e` e `pnpm test:image` | build | Postgres em container | `pnpm verify`, build, e2e e imagem Docker a cada PR e push na `main` |
| Dev remoto | local apontando para Neon | local | Neon branch `dev` | Testar com dados parecidos com os reais |
| Produção pessoal | Render free (Docker) | Vercel Hobby | Neon branch `production` | Uso diário em casa |
| Android | APK instalado direto no celular | bundle local no app | — (usa a API de produção) | Uso diário no celular |

Não existe staging: a branch `dev` do Neon e o ambiente local cumprem esse papel enquanto o uso for pessoal.

## Serviços e planos gratuitos

| Serviço | Uso | Plano | Limitações relevantes |
|---------|-----|-------|-----------------------|
| Render | API (container) | Free | Dorme após ~15 min sem requisição; primeira chamada leva ~1 min; 750 horas mensais por workspace, somando todos os serviços Free; portas SMTP bloqueadas |
| Vercel | Web app | Hobby | Proibido uso comercial (ok para uso pessoal) |
| Neon | PostgreSQL | Free | ~0,5 GB por projeto; horas de processamento mensais limitadas; dorme quando ocioso |
| AWS | Scheduler, Lambda, SQS, SSM (e S3 transitório, opcional) | Free plan → Paid plan dentro do Always Free | Ver "Custos da AWS" abaixo |
| Grafana Cloud | Logs, métricas, traces | Free | Retenção curta e cotas mensais |
| Sentry | Erros (API e web) | Developer (free) | Cota mensal de eventos |
| Google AI Studio | Gemini (parse e chat) | Free | Limite de requisições por minuto/dia; a API tem limite diário próprio |
| GitHub | Repositório + Actions | Free | Minutos de Actions limitados e proteção de branch indisponível em repositório privado |
| E-mail | Desligado em produção; depois, Resend pela API HTTP | Free | Adiado até existir domínio próprio ([ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md)). Localmente, a API grava prévias em `tmp/email-previews` |

### Regras para não acordar recursos à toa

- `GET /health` responde sem consultar o banco (o Neon pode dormir).
- Não há ping para manter a API acordada. O uso é esporádico, e mantê-la ligada o mês inteiro consumiria quase todas as 750 horas do workspace. Se um dia houver ping, ele chama só `/health`.
- O agendador acorda a API apenas nos horários dos jobs. Hoje é o workflow `.github/workflows/jobs.yml`, às 9h20 e 18h20 de Brasília ([ADR-0030](./adr/0030-gatilhos-e-agendamento-dos-alertas.md)); `gh workflow run jobs.yml` dispara na hora. Depois do deploy de `infra/`, a variável `JOBS_SCHEDULER=aws` passa o agendamento ao EventBridge.

## Custos da AWS

**Resposta curta:** usando só os serviços e limites previstos, o custo esperado é **zero**. O risco vem de criar por engano algo pago, e isso é controlado com as proteções abaixo.

### Como funciona a conta

- Contas novas começam no **Free plan**: créditos para explorar e **nenhuma cobrança possível** enquanto estiver nele. Ele acaba após cerca de 6 meses ou quando os créditos terminam; aí a conta é fechada, a menos que seja convertida para o **Paid plan**.
- Os serviços deste projeto estão no **Always Free**, que vale nos dois planos e não expira: Lambda (1 milhão de requisições/mês), SQS (1 milhão de requisições/mês), SNS (1 milhão de publicações/mês), EventBridge Scheduler (14 milhões de invocações/mês), SSM Parameter Store (parâmetros padrão).
- O uso previsto do app (alguns jobs por dia, dezenas de mensagens) fica muito abaixo desses limites.
- Antes do Free plan acabar, decidir: converter para Paid plan (o custo continua zero dentro do Always Free) ou desligar a etapa AWS (o agendamento volta para GitHub Actions).

### Proteções obrigatórias (antes de criar qualquer recurso)

1. **AWS Budgets** com alarme por e-mail em **US$ 1** (real e previsto).
2. **MFA** no usuário root; trabalhar com um usuário/role IAM, nunca com o root.
3. Toda a infra criada **só via CDK** (`infra/`), para saber exatamente o que existe e poder destruir com `cdk destroy`.
4. Logs do CloudWatch com **retenção de 7 dias** (padrão é para sempre).
5. Região única, a mesma para tudo (ex.: `us-east-1`).

### O que nunca criar neste projeto (geram custo fixo)

| Recurso | Por quê |
|---------|---------|
| NAT Gateway | Cobrança por hora (dezenas de dólares/mês) |
| Load Balancer (ALB/NLB) | Cobrança por hora |
| EC2, ECS Fargate, RDS, ElastiCache | Fora do Always Free; a API e o banco ficam no Render e no Neon |
| IPv4 público dedicado | Cobrado por hora |
| Secrets Manager | Cobra por segredo/mês; usar SSM Parameter Store |
| Chave KMS gerenciada pelo cliente | Cobra por chave/mês; usar a chave padrão da AWS |
| Lambda dentro de VPC | Exige NAT para sair para a internet |

S3 (bucket transitório da foto, se adotado) não está no Always Free: o custo de objetos que vivem minutos é de centavos, coberto pelos créditos no Free plan.

## Variáveis de ambiente

Validadas no boot da API (falha rápido se faltar alguma obrigatória). `.env.example` em cada app é a referência; valores reais ficam no painel do Render/Vercel ou no SSM, nunca no git.

| Variável | Onde | Observação |
|----------|------|------------|
| `DATABASE_URL` | API | URL com pooler do Neon, `sslmode=verify-full` |
| `DIRECT_DATABASE_URL` | API | Opcional. Conexão das migrations; sem ela, é derivada removendo `-pooler` do host do Neon |
| `JWT_SECRET`, `JWT_EXPIRATION` | API | Segredo forte e único por ambiente |
| `CORS_ORIGIN` | API | Origem do web. `capacitor://localhost` e `https://localhost` são sempre aceitas |
| `APP_URL` | API | URL pública do web (links de convite e reset) |
| `GOOGLE_CLIENT_ID` / `VITE_GOOGLE_CLIENT_ID` | API / web | Mesmo Client ID web, também no app. O Android exige ainda um Client ID próprio no Google Cloud |
| `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL` | API | Gemini, lidas por `inventory` e `assistant`. Sem chave, o texto e o chat usam regras fixas e a leitura de foto fica indisponível |
| `AI_PARSE_DAILY_LIMIT`, `AI_CHAT_DAILY_LIMIT` | API | Limite diário por usuário, em memória. `AI_PARSE_DAILY_LIMIT` (padrão 50; `0` desliga) é compartilhado por texto e foto de entrada e texto de baixa em `inventory`; `AI_CHAT_DAILY_LIMIT` (padrão 40; `0` desliga) vale para o chat |
| `UPLOAD_MAX_MB` | API | Tamanho máximo da foto do cupom, de 1 a 20 MB (padrão 8). A imagem fica só em memória |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | API | Web Push; sem chaves, fica desligado. O web obtém a chave pública pela API |
| `FCM_SERVICE_ACCOUNT` | API | JSON da conta de serviço do Firebase, puro ou em base64. Sem ele, o push nativo fica desligado |
| `INTERNAL_JOBS_SECRET` | API e Lambda | Opcional, mínimo de 32 caracteres. Protege `/internal/*`. No GitHub, é um secret opcional do workflow de jobs |
| `INTERNAL_JOBS_GITHUB_REPOSITORY_ID` | API | Id do repositório cujo workflow de jobs é aceito por OIDC. Já definido no `Dockerfile` |
| `JOBS_SCHEDULER` | GitHub (variable) | `aws` desliga o cron do GitHub; o disparo manual continua |
| `API_URL` | GitHub (variable) | Opcional. URL da API chamada pelo workflow de jobs |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS` | API | Opcionais. Gateway OTLP/HTTP do Grafana Cloud e cabeçalho `Authorization=Basic%20<credencial>`. Sem o endpoint, a telemetria fica desligada |
| `SENTRY_DSN` / `VITE_SENTRY_DSN` | API / web | Opcionais. Enviam erros inesperados ao Sentry |
| `VITE_API_BASE_URL` | Web | URL da API, sem barra final. Vazia no desenvolvimento local (proxy do Vite). Na Vercel, definida só em Production |
| `NF_PRIORITY_STATES`, `NF_MOCK_COLLECTOR` | API | Lidas por `inventory`. UFs habilitadas (padrão `SP,MG,BA,RJ,PR`); `NF_MOCK_COLLECTOR=true` devolve uma nota fictícia e é só para dev |

## Branches e pull requests

**Estado atual**, configurado na Etapa 1 ([ADR-0017](./adr/0017-branches-curtas-pr-ci-obrigatorio.md)).

1. Criar uma branch curta a partir da `main` para uma task ou um pequeno grupo de tasks.
2. Testar localmente e abrir um pull request para a `main`. O nome da branch segue `<tipo>/ei-<NNN>-<slug>`.
3. O GitHub Actions roda `pnpm verify`, o build, `pnpm test:e2e`, o teste da imagem Docker e a checagem dos commits. O merge só é liberado com o CI verde, sem exigir aprovação de outra pessoa.
4. O merge (merge commit) dispara o deploy, e a branch é apagada.

A `main` é a única branch permanente. As branches `production` e `dev` do Neon são do banco e não têm relação com as branches do git.

## Deploy

| Peça | Como |
|------|------|
| API | Merge na `main` → Render espera o CI passar → build de `apps/api/Dockerfile` → o container aplica migrations pendentes → sobe ([configuração](../apps/api/README.md#deploy-no-render), [reversão](../apps/api/README.md#reverter-o-deploy)). Desligamento gracioso ao receber `SIGTERM` |
| Web | Merge na `main` → Vercel build de `apps/web` ([configuração](../apps/web/README.md#deploy-na-vercel)). Só a `main` gera deploy, para poupar a cota diária |
| Infra AWS | Manual e consciente: `pnpm --filter @estoque/infra cdk diff` e depois `cdk deploy` ([guia](../infra/README.md)) |
| Android | `pnpm --filter @estoque/web build:android` → instalar o APK ([guia](../apps/web/ANDROID.md)) |

## Android (Capacitor)

- Build pela linha de comando ([guia](../apps/web/ANDROID.md)); instalação do APK direto no celular (sem Play Store).
- Login Google nativo exige um Client ID Android (SHA-1 da chave de assinatura) no Google Cloud.
- Push nativo exige um projeto Firebase (FCM, gratuito).
- iOS: exige Mac com Xcode; com conta Apple gratuita o app instalado expira em 7 dias. Fica opcional.
