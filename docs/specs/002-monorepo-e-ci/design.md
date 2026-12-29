# 002 — Design: Fundação do monorepo e CI

## Estilo arquitetural
**Escolha:** não se aplica a um módulo. Esta spec monta o monorepo pnpm ([ADR-0003](../../adr/0003-monorepo-com-contratos-compartilhados.md)) e prepara as regras de dependência do monolito modular.
**Por quê:** ainda não há código de negócio novo; o trabalho é de estrutura, verificação e deploy.
**Por que não Turborepo/Nx:** com poucos pacotes, `pnpm -r` resolve. **Por que não manter repositórios separados:** os contratos compartilhados exigiriam publicar versões a cada mudança.

## Estrutura ao fim da etapa

```
estoque-inteligente/
├── apps/
│   ├── api/                 # reservada para a Etapa 2 (só README)
│   └── web/                 # @estoque/web — client legado
├── packages/
│   ├── config/              # @estoque/config — tsconfig, eslint, prettier
│   └── contracts/           # @estoque/contracts — Zod + Vitest
├── infra/                   # reservada para a Etapa 9 (só README)
├── legacy/
│   └── api/                 # @estoque/legacy-api — Express legado
├── tools/                   # scripts da raiz e exemplos do lint de arquitetura
├── .github/workflows/ci.yml
├── docs/  .cursor/  AGENTS.md  README.md
├── docker-compose.yml
├── .dependency-cruiser.cjs
├── package.json  pnpm-workspace.yaml  pnpm-lock.yaml
└── .gitignore  .gitattributes  .nvmrc
```

| Origem | Destino |
|--------|---------|
| `estoque-inteligente-client/` | `apps/web/` |
| `estoque-inteligente-service-api/` | `legacy/api/` |
| `estoque-inteligente-lading-page/` | Fica onde está, ignorada pelo `.gitignore` da raiz |

Só os arquivos versionados (`git ls-files`) são copiados, sem `package-lock.json`. Os `.env` locais são copiados à parte e continuam fora do git. As pastas antigas ficam ignoradas até o fim da etapa e só saem do workspace com confirmação do usuário.

### Scripts da raiz

| Script | O que faz |
|--------|-----------|
| `pnpm dev` | API legada e web em paralelo |
| `pnpm build` | Build dos pacotes que têm build |
| `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm lint:arch`, `pnpm test` | Cada checagem isolada |
| `pnpm verify` | As cinco checagens acima, em sequência |
| `pnpm db:setup` | Carrega o schema no Postgres local |

Scripts auxiliares são escritos em Node (`tools/*.mjs`), para rodarem igual no Windows e no Linux.

## Pacotes novos

- **`packages/config`:** `tsconfig.base.json` (`strict`), configuração do ESLint (flat config com typescript-eslint) e do Prettier. Vale para código novo; `legacy/api` e o JavaScript de `apps/web` ficam de fora.
- **`packages/contracts`:** `HealthResponseSchema` e `HealthResponse`, espelhando o `{ "status": "ok" }` que o legado já responde. O pacote gera JavaScript e declarações em `dist/`, para servir tanto ao Nest quanto ao Vite.
- **Ferramentas:** versões estáveis vigentes de TypeScript, ESLint, Zod, Vitest e dependency-cruiser, conferindo a compatibilidade entre elas. Node na versão LTS suportada por Render, Vercel e GitHub Actions, fixada em `.nvmrc` e `engines`; pnpm fixado em `packageManager`.

## Lint de arquitetura

| Regra | Proíbe |
|-------|--------|
| `contracts-independent` | `packages/contracts` importar `apps/*` ou `legacy/*` |
| `no-cross-app` | `apps/web` importar `apps/api` ou `legacy/api`, e o inverso |
| `no-circular` | Ciclos no código novo |
| `domain-pure`, `application-isolated`, `no-cross-module`, `shared-independent` | As violações descritas em [02-arquitetura.md](../../02-arquitetura.md#regras-de-dependência) |

Como `apps/api` ainda está vazia, as regras de camadas são provadas contra uma árvore de exemplo em `tools/arch-fixtures/`, com um caso válido e um inválido por regra. Os exemplos inválidos ficam fora da checagem principal.

## Testes legados

Cada pacote legado ganha um script `test` que executa os arquivos `tests/*.test.mjs` existentes, inclusive os que hoje não têm script no `package.json`. São 15 na API e 4 no web. O executor define valores fictícios para `DATABASE_URL` e `JWT_SECRET`, ignorando o `.env` local.

`tests/apiFlow.test.mjs` precisa da API no ar e de banco. Ele vira `test:e2e` e roda no CI contra o Postgres em container.

## Banco

- **Migrations:** nenhuma. O schema continua vindo de `legacy/api/database.sql`.
- **Local:** `docker-compose.yml` com `postgres:17`, volume nomeado, `healthcheck` e porta publicada só em `127.0.0.1`. A porta do host é configurável, porque já existe um PostgreSQL 17 instalado na máquina.
- **Carga:** `pnpm db:setup` usa o driver `pg`, aceita apenas `localhost` e `127.0.0.1` e não reaplica o schema se as tabelas já existirem. Os catálogos continuam sendo preenchidos no boot da API.
- O `.env` local da API passa a apontar para o container. A branch `dev` do Neon fica para testes manuais pontuais.

## CI e fluxo de branches

```mermaid
flowchart LR
  B[Branch curta] --> PR[Pull request]
  PR --> CI{CI verde?}
  CI -- não --> B
  CI -- sim --> M[Merge na main]
  M --> CI2[CI na main]
  CI2 --> R[Render]
  M --> V[Vercel]
```

| Item | Configuração |
|------|--------------|
| Gatilhos | `pull_request` e `push` na `main`, sem filtro de caminho |
| Jobs | `verify` (`pnpm verify` + `pnpm build`), `e2e` (Postgres 17 + `test:e2e`) e `commits` (só em PR) |
| Proteção da `main` | Ruleset exigindo PR, 0 aprovações e os checks do CI; bloqueia force push e exclusão |
| Merge | Merge commit, preservando um commit por task; exclusão automática da branch |
| Commits | commitlint com a configuração convencional, aplicado aos commits do PR |

O primeiro commit do monorepo entra direto na `main`, antes de a proteção existir. Todo o resto da etapa já segue o fluxo de PR.

## Deploy

| Peça | Mudança |
|------|---------|
| Render | Mesmo serviço. Em Settings → Build → Source, trocar para o monorepo. Runtime Node mantido, raiz do repositório como diretório de trabalho, instalação filtrada de `@estoque/legacy-api` e start dentro de `legacy/api`. Auto-deploy em "After CI Checks Pass" e build filter para `legacy/api/**` e o lockfile |
| Vercel | Mesmo projeto. Reconectar o git ao monorepo, Root Directory `apps/web`, mantendo o acesso a arquivos fora dele e o `vercel.json` atual |
| Preview | `VITE_API_BASE_URL` restrita ao ambiente Production e CORS sem as origens de preview |

Trocar a origem no Render dispara um deploy imediato, por isso a troca só acontece com a `main` verde. Para desfazer, basta apontar os dois serviços de volta aos repositórios antigos.

## Observabilidade
- Logs e métricas da aplicação não mudam. O resultado de cada checagem fica no histórico do GitHub Actions.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Schema de `contracts`; regras do lint de arquitetura; recusa de host remoto no `db:setup`; testes legados |
| integration | `test:e2e` do legado contra Postgres em container |
| browser | App local após a mudança e app em produção após a troca de origem |
| manual | Bloqueio de merge, espera do CI no Render, ausência de segredos no repositório |

## Conceitos aplicados
- Docker Compose — `05-docker-kubernetes.md` §4 — Postgres local com volume e healthcheck.
- Monolito modular e fronteiras — `04-arquitetura.md` §7 — regras do dependency-cruiser.
- Qualidade automatizada — `04-arquitetura.md` §8 — `pnpm verify`, CI e proteção da `main`.
- Branches curtas e integração contínua — trunkbaseddevelopment.com — o próprio fluxo de PR usado na etapa.

## Decisões
1. **Repositório público** — confirmado pelo usuário. Mantém a visibilidade atual e permite bloquear merges no GitHub Free; `docs/` fica visível para qualquer pessoa.
2. **Legado dentro do workspace** — um lockfile e um comando só. Na Etapa 2 o Nest vai carregar o legado no mesmo processo, o que fica mais simples assim.
3. **Sem ESLint e Prettier no legado** — evita um diff enorme sem ganho. O legado é protegido pelos testes e pelo build.
4. **`apps/api` e `infra/` só com README** — o git não guarda pastas vazias, e criar pacotes sem código anteciparia decisões das Etapas 2 e 9.
5. **CI sem filtro de caminho** — um check obrigatório que não roda trava o PR, e o Render não publica commits sem nenhum check.
6. **Mesmos serviços no Render e na Vercel** — preserva URLs, variáveis, CORS e as origens autorizadas no Google.
7. **Preview isolado da produção** — sem API de teste, ligar o preview à produção misturaria dados e exigiria abrir o CORS. O preview mostra só as telas públicas; o teste de verdade é local.
8. **Merge commit** — mantém a rastreabilidade entre task e commit que o squash apagaria.

## Riscos
- Docker exige WSL 2, permissão de administrador e reinício — instalar no começo da etapa.
- Dependência não declarada no legado quebra com o `node_modules` estrito do pnpm — declarar a dependência que faltar.
- `pnpm import` pode mudar versões do legado — importar a partir dos `package-lock.json` e conferir com testes e build.
- Segredo ou dado pessoal em `docs/` — revisar o conteúdo antes do primeiro push.
- `test:e2e` do legado pode estar desatualizado — rodar localmente antes de torná-lo obrigatório; corrigir a causa, sem pular o teste.
- Falha na troca de origem — trocar um serviço por vez e manter os repositórios antigos ativos até validar.
