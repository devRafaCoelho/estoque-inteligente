# Estoque Inteligente — Service API

API HTTP do **Estoque Inteligente**: autenticação, estoque doméstico, entrada e baixa (texto, foto, NF-e), lista de compras, financeiro, chat com assistente, notificações, Web Push, e-mail transacional e conta familiar.

Pacote `@estoque/legacy-api` do monorepo. Roda dentro do processo de [`apps/api`](../../apps/api/README.md), que entrega a ele as rotas ainda não migradas. Para subir o projeto inteiro, siga o [README da raiz](../../README.md).

## Stack

| Item | Tecnologia |
|------|------------|
| Runtime | Node.js 26 |
| HTTP | Express 4 |
| Banco | PostgreSQL (`pg`) |
| Validação / contrato | Joi (`schemas/`) + DTOs (`dto/v1/`) |
| Auth | JWT + bcryptjs; Google (`google-auth-library`); Apple (JWKS) |
| IA | OpenAI SDK → endpoint Gemini (opcional) |
| E-mail | Nodemailer (SMTP) |
| Push | `web-push` (VAPID) |
| Logs | Winston |
| Docs HTTP | Swagger / OpenAPI (`swagger-ui-express`) |
| NF-e | axios/fetch + cheerio (portais SEFAZ) |

Sem Redis/BullMQ. Rate limit de IA é **em memória** (por processo). Sem `SMTP_HOST`, e-mails viram arquivo em `EMAIL_PREVIEW_DIR`. Sem VAPID, push fica desligado. Sem `AI_API_KEY`, parse de texto usa heurístico; `parse-image` exige chave.

## Arquitetura

```
routes → middlewares → controllers → services → repositories
         schemas (entrada)          dto/v1 (saída)
         mail / bootstrap / docs
```

Entrada: `src/embedded.js`, usada pelo processo único. `src/index.js` sobe o legado avulso para investigação local. Ele não serve para reverter o deploy, porque as rotas migradas foram removidas; veja [Reverter o deploy](../../apps/api/README.md#reverter-o-deploy).

## Banco de dados

O schema agora vem das migrations em `apps/api/prisma/migrations`. O **`database.sql`** é o ponto de partida histórico.

Localmente, na raiz do monorepo:

```bash
docker compose up -d --wait
pnpm db:setup
```

Os catálogos vêm do seed do Prisma. `src/bootstrap/` só roda no legado avulso.

Zerar o banco local:

```bash
docker compose down -v
docker compose up -d --wait
pnpm db:setup
```

## Como rodar

No dia a dia, use `pnpm dev` na raiz. As variáveis ficam em `apps/api/.env`.

Para subir o legado avulso localmente (sem as rotas já migradas):

1. Copie `.env.example` → `.env` e confira `DATABASE_URL` e `JWT_SECRET`.
2. Suba o PostgreSQL e aplique o schema, como acima.
3. Instale e suba, a partir desta pasta:

```bash
pnpm install
pnpm start         # simples
pnpm dev:legacy    # watch em ./src
```

API em `http://localhost:3001`. Health: `GET /health`.

## Swagger

| Recurso | URL |
|---------|-----|
| UI | http://localhost:3001/api-docs |
| Spec JSON | http://localhost:3001/api-docs.json |

Em **Authorize**, use o JWT de login/cadastro (sem prefixo `Bearer`). Spec em `src/docs/`.

## Variáveis de ambiente

Principais (ver `.env.example`):

| Variável | Uso |
|----------|-----|
| `DATABASE_URL` | Postgres |
| `JWT_SECRET` / `JWT_EXPIRATION` | Sessão |
| `CORS_ORIGIN` | Origens do front (vírgula: local + produção) |
| `APP_URL` | Base dos links em e-mails (convite, reset) |
| `GOOGLE_CLIENT_ID` / `APPLE_*` | OAuth (opcional) |
| `AI_API_KEY` / `AI_BASE_URL` / `AI_MODEL` | Parse e chat |
| `AI_PARSE_DAILY_LIMIT` / `AI_CHAT_DAILY_LIMIT` | Cotas diárias (0 = off) |
| `UPLOAD_MAX_MB` | Tamanho máximo da foto de cupom (processada em memória, nunca gravada) |
| `NF_PRIORITY_STATES` / `NF_MOCK_COLLECTOR` | Collectors NF-e |
| `SMTP_*` / `EMAIL_FROM` | E-mail real (sem `SMTP_HOST` = só preview em arquivo) |
| `VAPID_*` | Web Push |

### E-mail no Render (convite Hotmail etc.)

O envio local e o do Render usam as **mesmas** variáveis — se o Hotmail chega no PC e não no Render, em geral falta config no painel ou o Gmail bloqueia o IP do datacenter.

No serviço da API no Render, defina pelo menos:

- `SMTP_HOST=smtp.gmail.com`
- `SMTP_PORT=587`
- `SMTP_SECURE=false`
- `SMTP_USER=` e-mail Gmail completo
- `SMTP_PASS=` **senha de app** (não a senha normal da conta)
- `EMAIL_FROM=` o **mesmo** endereço do `SMTP_USER`
- `APP_URL=` URL pública do front (links do convite)

No log de boot, procure:

- `SMTP verificado com sucesso` → SMTP ok
- `SMTP não configurado em produção` → vars ausentes no Render
- `SMTP configurado, mas a verificação falhou` → senha de app / bloqueio Gmail

Após o deploy, um convite sem e-mail ainda gera link (compartilhar no app). Em falha, o log mostra `Convite criado, mas e-mail não entregue pelo SMTP`.

Gmail SMTP a partir de cloud (Render) é frágil para Hotmail/Outlook; se precisar de entrega estável, preferir Resend/SendGrid/Mailgun com domínio próprio.

## Domínios da API

### Auth e conta

- Cadastro/login e-mail+senha; Google/Apple via `idToken`
- Reset de senha; vincular provedor; perfil e preferências
- Soft-delete de conta

### Catálogos

- `GET /api/product-categories`, `/api/stock-units`, `/api/brazilian-states`

### Produtos e estoque

- CRUD, consumo pontual, marcar acabou, histórico de movimentos
- Escopo **solo** (`user_id`) ou **familiar** (`household_id`) via `resolveScope`

### Entrada (intake) e baixa (stock-out)

Fluxo padrão: **parse → draft → preview/edição → confirm/cancel**.

- Texto (IA ou heurístico), imagem (visão), QR/chave NF-e
- Confirm atualiza quantidade e, na compra com preço, gera financeiro

### NF-e

Adapters: **SP, MG, BA, RJ, PR** (allowlist `NF_PRIORITY_STATES`).  
UF sem suporte → erro com fallback sugerido para foto.  
Observabilidade: `nf_collector_logs`, `GET /api/nf/coverage`, `GET /api/nf/collector-stats`.

### Lista de compras

- Lista ativa, geração por regras, itens, modo de visualização
- Share por token (hash no banco); estimativa de gasto no client a partir dos preços médios

### Conta familiar

- Casa, membros (`owner` / `member`), convites por e-mail
- Estoque e lista compartilhada no escopo da casa; financeiro agrega compras dos membros na leitura

### Chat

- Sessão + mensagens; tools propõem baixa/lista/compra/dica — mutações passam pelo preview no client

### Dashboard, notificações, push, financeiro

- Stats ok/low/out; alertas in-app (monitor dispara na listagem)
- Web Push + quiet hours; digest por script `pnpm notifications:digest`
- Summary, categorias, série mensal, tips

## Como testar

Na raiz do monorepo, com o Docker rodando, o teste de fluxo sobe o processo único num banco descartável:

```bash
pnpm test:e2e
```

Testes unitários / de domínio (não precisam de servidor, salvo se o próprio script subir/usar DB):

```bash
pnpm test          # todos de uma vez
pnpm test:rate-limit
pnpm test:consumption
pnpm test:nudge
pnpm test:nudge-policy
pnpm test:stock-rules
pnpm test:propose-intake
pnpm test:finance-tips
pnpm test:shopping-spend
pnpm test:shopping-share
pnpm test:shopping-share-privacy
pnpm test:household
pnpm test:household-scope
pnpm test:nf-url
pnpm test:nf-collectors
```

Digest de e-mail (opt-in nas preferências):

```bash
pnpm notifications:digest
```

## Estrutura de pastas (resumo)

```
database.sql
src/
  embedded.js / index.js / app.js
  bootstrap/          # catálogos no boot do modo avulso
  config/             # env, db
  routes/ controllers/ services/ repositories/
  schemas/ dto/v1/ middlewares/ helpers/ utils/
  mail/ docs/ scripts/
  services/nf/        # collectors e factory
tests/
```

## Notas de operação

- `CORS_ORIGIN` aceita várias origens separadas por vírgula.
- Cadastro/convite **não falham** se o SMTP timeoutar; o erro fica no log.
- Reset de senha depende de e-mail entregue (SMTP configurado).
- Em hosting free (ex.: Render), cold start e SMTP externo podem ser lentos.

## Deploy no Render

A produção roda a imagem Docker de `apps/api` ([configuração e reversão](../../apps/api/README.md#deploy-no-render)). A tabela abaixo é a configuração antiga, usada só para voltar ao legado avulso:

| Campo | Valor |
|-------|-------|
| Source | `devRafaCoelho/estoque-inteligente`, branch `main` |
| Runtime | Node (versão lida do `.nvmrc` da raiz) |
| Root Directory | vazio (raiz do repositório) |
| Build Command | `npx --yes pnpm@12.31.0 install --frozen-lockfile --prod --filter @estoque/legacy-api` |
| Start Command | `cd legacy/api && node src/index.js` |
| Auto-Deploy | After CI Checks Pass |
| Build Filters (Included Paths) | `legacy/api/**` e `pnpm-lock.yaml` |

Ao atualizar o `packageManager` da raiz, atualize também a versão do pnpm no Build Command.
