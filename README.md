# Estoque Inteligente

App de estoque doméstico para uso pessoal. Registra compras e consumo, avisa o que está acabando e monta a lista de compras. Toda alteração de estoque passa por uma prévia antes de ser confirmada.

O projeto está em reestruturação por etapas. Veja o [status atual](./docs/00-status-atual.md), o [roadmap](./docs/05-roadmap.md) e o [índice da documentação](./docs/README.md).

## Estrutura

| Caminho              | Conteúdo                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------- |
| `apps/web`           | Web app em React + Vite + TypeScript e [app Android](./apps/web/ANDROID.md) (`@estoque/web`) |
| `apps/api`           | API em NestJS (`@estoque/api`)                                                               |
| `packages/contracts` | Schemas Zod compartilhados (`@estoque/contracts`)                                            |
| `packages/config`    | Configurações de TypeScript, ESLint e Prettier (`@estoque/config`)                           |
| `infra`              | [Infraestrutura na AWS com CDK](./infra/README.md)                                           |
| `observability`      | [Painel e alertas do Grafana](./observability/README.md)                                     |
| `labs/kubernetes`    | [Laboratório local de Kubernetes](./labs/kubernetes/README.md)                               |
| `tools`              | Scripts da raiz                                                                              |
| `docs`               | Documentação, ADRs e specs                                                                   |

## Pré-requisitos

- Git.
- Node.js 26 (versão em `.nvmrc`).
- pnpm 12.31.0. O Node 26 não traz o corepack, então instale com `npm install -g pnpm@12.31.0`.
- Docker com Compose. No Windows, use o Docker Desktop com WSL 2 e deixe-o aberto.

Os comandos abaixo funcionam no PowerShell, no Git Bash e no Linux.

## Primeira execução

```bash
git clone https://github.com/devRafaCoelho/estoque-inteligente.git
cd estoque-inteligente
pnpm install
```

Crie os arquivos de ambiente. Os valores de exemplo já servem para rodar localmente:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

Suba o banco, aplique as migrations e inicie o app:

```bash
docker compose up -d --wait
pnpm db:setup
pnpm dev
```

- Web: http://localhost:5173 (crie uma conta em "Cadastre-se").
- API: http://localhost:3001/health.
- Documentação da API: http://localhost:3001/api/docs.

Nas próximas vezes, basta `docker compose up -d --wait` e `pnpm dev`.

## Banco local

O PostgreSQL 17 roda no Docker em `127.0.0.1:5433`, com usuário e senha `postgres` e banco `estoque_inteligente`. Os dados ficam num volume e sobrevivem a `docker compose down`.

`pnpm db:setup` aplica as migrations de `apps/api/prisma/migrations` e o seed dos catálogos. Um banco local criado antes pelo `database.sql` é adotado sem perder dados. O comando só aceita bancos locais.

Para criar uma migration, veja [apps/api/README.md](./apps/api/README.md#migrations).

Para usar outra porta, defina `POSTGRES_PORT` num arquivo `.env` na raiz e ajuste a porta em `DATABASE_URL`, dentro de `apps/api/.env`.

Para apagar os dados locais e recomeçar: `docker compose down -v`, `docker compose up -d --wait` e `pnpm db:setup`.

## Scripts

| Comando             | O que faz                                                              |
| ------------------- | ---------------------------------------------------------------------- |
| `pnpm dev`          | Sobe a API e o web                                                     |
| `pnpm build`        | Gera o build dos pacotes                                               |
| `pnpm db:setup`     | Aplica migrations e seed no banco local                                |
| `pnpm verify`       | Roda typecheck, lint, formatação, lint de arquitetura e testes         |
| `pnpm typecheck`    | Checa os tipos                                                         |
| `pnpm lint`         | Roda o ESLint                                                          |
| `pnpm format:check` | Confere a formatação (`pnpm exec prettier --write .` corrige)          |
| `pnpm lint:arch`    | Checa as regras de dependência                                         |
| `pnpm test`         | Roda os testes, sem precisar de banco                                  |
| `pnpm test:image`   | Testa a imagem Docker da API; veja `apps/api/README.md`                |
| `pnpm test:e2e`     | Testes de integração e de fluxo em bancos descartáveis; exige o Docker |

Para atuar num pacote só, use `pnpm --filter @estoque/web <script>`.

## Fluxo de trabalho

1. Crie uma branch curta a partir da `main`: `git switch -c feat/ei-123-descricao`.
2. Faça commits no padrão Conventional Commits, em inglês, com o ID da task: `feat(web): add example [EI-123]`.
3. Rode `pnpm verify` e abra um pull request para a `main`.
4. O CI roda `verify`, `e2e` (que também testa a imagem Docker) e `commits`. O merge só é liberado com os três verdes.
5. Faça o merge com merge commit. A branch é apagada automaticamente.

As regras para agentes estão em [AGENTS.md](./AGENTS.md).

## Deploy

- A API vai para o Render como imagem Docker depois que o CI da `main` passa, quando há mudanças que a afetam. Detalhes e reversão em [apps/api/README.md](./apps/api/README.md#deploy-no-render).
- O web vai para a Vercel a cada merge que afete `apps/web`. Só a `main` gera deploy. Detalhes em [apps/web/README.md](./apps/web/README.md#deploy-na-vercel).
