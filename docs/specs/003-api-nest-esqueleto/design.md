# 003 — Design: Esqueleto da API Nest e migrations

## Estilo arquitetural
**Escolha:** não se aplica a um módulo. Esta spec cria só o código transversal em `apps/api/src/shared/`, organizado em módulos Nest por responsabilidade.
**Por quê:** ainda não há regra de negócio. O trabalho é preparar a base do monolito modular ([ADR-0004](../../adr/0004-api-nestjs-monolito-modular.md)).
**Por que não criar os nove módulos vazios:** anteciparia decisões das próximas etapas. **Por que não envolver o Prisma numa porta genérica:** nos módulos em camadas o repositório usa o Prisma direto; nos hexagonais a porta nasce junto com o caso de uso ([ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md)).

## Estrutura

```
apps/api/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   │   ├── 0_baseline/
│   │   └── <data>_add_updated_at_triggers/
│   └── seed.ts
├── prisma.config.ts
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── app.setup.ts          # configuração HTTP comum à execução e aos testes
│   ├── generated/prisma/     # cliente gerado, fora do git
│   └── shared/
│       ├── config/
│       ├── database/
│       ├── errors/
│       ├── logging/
│       ├── auth/
│       ├── health/
│       ├── validation/
│       └── openapi/
├── test/                     # apoio e rotas usadas só nos testes
└── .env.example
```

| Peça | Escolha |
|------|---------|
| Framework | NestJS 12 com o adapter Express, em ESM |
| Build | `tsc`, com `experimentalDecorators` e `emitDecoratorMetadata` ligados só em `apps/api` |
| Testes | Vitest, com transformação que preserve os metadados dos decorators |
| ORM | Prisma 7 (`prisma@7` e `@prisma/client@7`) com `@prisma/adapter-pg` |

Enquanto a spec 004 não chega, a API Nest sobe na porta 3002, para conviver com o legado na 3001. O `pnpm dev` da raiz compila `@estoque/contracts` antes de iniciar.

## Configuração

Um módulo global lê o ambiente uma vez, valida com Zod e entrega um objeto tipado. Os nomes são os mesmos do legado, para reaproveitar as variáveis do Render.

| Variável | Regra |
|----------|-------|
| `NODE_ENV` | `development`, `production` ou `test` |
| `PORT` | Porta válida |
| `DATABASE_URL` | URL `postgres://` ou `postgresql://`, obrigatória |
| `JWT_SECRET` | Obrigatória |
| `CORS_ORIGIN` | Lista separada por vírgula |
| `LOG_LEVEL` | Aceita os níveis do legado; `http` vira `debug` |

Variáveis desconhecidas são ignoradas, porque o legado usa outras.

## Contratos da API

| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/health` | — | `HealthResponse` | — | sim |
| GET | `/api/docs` | — | Swagger UI | — | sim |
| GET | `/api/docs-json` | — | Documento OpenAPI | — | sim |

Schemas em `packages/contracts` (Zod): `HealthResponseSchema` (existente), `ProblemDetailsSchema` e `FieldErrorSchema`.

### Validação
Conforme o [ADR-0019](../../adr/0019-validacao-zod-nativa-do-nest.md), o `StandardSchemaValidationPipe` global valida a entrada e o `StandardSchemaSerializerInterceptor` global valida a saída. As mensagens do Zod saem em português. Campos desconhecidos são descartados, como no legado. Uma resposta fora do contrato vira `500` e é registrada no log.

### Erros
Um filtro global captura todas as exceções e responde `application/problem+json`:

| Campo | Conteúdo |
|-------|----------|
| `type` | `urn:estoque-inteligente:problem:<codigo>`, por exemplo `validation-error` |
| `title` | Título curto e fixo por tipo, em português |
| `status` | Status HTTP |
| `detail` | Mensagem em português para o usuário |
| `instance` | Caminho da requisição, sem query string |
| `errors` | Lista de `{ field, message }`, só em erros de validação |
| `error` | Compatibilidade: igual a `detail` |
| `details` | Compatibilidade: lista de mensagens na validação ou o objeto informado pelo erro |

| Origem | Status |
|--------|--------|
| Entrada inválida | `422` |
| Token ausente ou inválido | `401`, com as mesmas mensagens do legado |
| Violação de unicidade no banco | `409`, sem o detalhe do banco |
| `HttpException` | O status dela |
| Erro inesperado | `500` |

Erros de domínio das próximas etapas serão ligados a um status por um registro no módulo de erros, para o domínio não conhecer HTTP.

## Autenticação
- `JwtAuthGuard` global, com `@nestjs/jwt`. O decorator `@Public()` libera uma rota e `@CurrentUser()` entrega `{ id, email }`.
- Mesmo segredo e mesmo algoritmo do legado (HS256, o padrão do `jsonwebtoken`), fixado na verificação.
- Como no legado, o guard não consulta o banco. A checagem de conta excluída fica para o módulo `account`.
- Os guards globais do Nest valem só para rotas do Nest, o que importa na spec 004.

## CORS
Mesma lista de origens do legado, e requisições sem `Origin` são aceitas. Uma origem desconhecida não recebe o cabeçalho de liberação. O id de correlação é exposto ao navegador.

## Banco
- **Migrations:**
  - `0_baseline`: cópia de `legacy/api/database.sql`. Gerar a baseline a partir do `schema.prisma` perderia os `CHECK` e poderia alterar índices parciais.
  - `add_updated_at_triggers`: função e triggers.
  - A única tabela nova é `_prisma_migrations`, criada pelo próprio Prisma.
- **Adoção de banco existente:** `prisma migrate resolve --applied 0_baseline`. `pnpm db:setup` faz isso sozinho quando encontra as tabelas sem histórico de migrations.
- **Índices:** nenhum novo. Os existentes, inclusive parciais e o GIN de `pg_trgm`, são preservados.
- **Transação / concorrência:** o seed roda numa transação, com upsert pela chave primária. O `prisma migrate deploy` usa lock consultivo.
- **Triggers:** `set_updated_at()` atribui `NOW()` em `BEFORE UPDATE` nas oito tabelas com a coluna: `users`, `user_preferences`, `households`, `products`, `stock_intakes`, `stock_outs`, `shopping_lists` e `chat_sessions`. Fica no banco porque legado e Nest escrevem nas mesmas tabelas. Os modelos Prisma não usam `@updatedAt`.
- **Seed:** mesmos códigos, rótulos e ordem de `legacy/api/src/bootstrap/ensureReferenceData.js`.
- **Conexão:** o Prisma conecta sob demanda, para `/health` funcionar com o banco fora do ar, e fecha as conexões ao encerrar.
- **Cliente gerado:** gerado antes de typecheck, build e testes, e ignorado por git, ESLint, Prettier e dependency-cruiser.

## Observabilidade
- **Logs:** `nestjs-pino` ([ADR-0013](../../adr/0013-observabilidade.md)). JSON em produção e formato legível em desenvolvimento.
- **Correlação:** cabeçalho `X-Request-Id`. Um valor recebido é reaproveitado se tiver formato seguro e até 128 caracteres; caso contrário, um UUID é gerado. O campo `requestId` acompanha todos os logs da requisição.
- **Campos por requisição:** método, rota, status, duração e `userId`. Cabeçalhos, corpo e query string ficam de fora. `/health` não gera log de requisição.
- **Métricas:** ficam para a Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Configuração, mapeamento de erros, guard e id de correlação |
| HTTP em memória | Validação, filtro, guard, CORS e OpenAPI, com um controller que existe só nos testes |
| integration (`*.int.spec.ts`) | Equivalência entre baseline e `database.sql`, adoção de banco existente, triggers, seed e leitura de todos os modelos |
| contract | `/health` e respostas de erro contra os schemas Zod |
| e2e | Teste de fluxo do legado sobre o banco migrado |

Os testes de integração rodam dentro de `pnpm test:e2e`, num banco descartável. Assim usam o job `e2e`, que já é obrigatório, e `pnpm verify` segue sem banco.

## Conceitos aplicados
- SOLID e inversão de dependência — `04-arquitetura.md` §2 — configuração, Prisma e logger injetados pelo Nest.
- Camadas — `04-arquitetura.md` §3 — separação entre controller, guard, filtro e acesso a dados.
- Erros RFC 9457 — `06-api-rest.md` §5 — filtro global.
- Autenticação e segurança — `06-api-rest.md` §8 — guard JWT global e CORS.
- Triggers — `07-banco-de-dados.md` §3 — `set_updated_at`.
- ORM e migrations — `07-banco-de-dados.md` §4 — introspecção, baseline e seed.
- Logs estruturados — `08-observabilidade.md` §2 — pino com id de correlação.

## Decisões
1. **Prisma 7** — o Prisma 8 estável saiu em 2026-12-22 e é uma reescrita, sem `@prisma/client` e sem os comandos previstos no ADR-0008. A linha 7 tem `db pull`, baseline e `migrate deploy`. A versão major fica fixada.
2. **Validação nativa do Nest 12** — [ADR-0019](../../adr/0019-validacao-zod-nativa-do-nest.md).
3. **Erros compatíveis com o web legado** — [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md).
4. **Autenticação obrigatória por padrão** — esquecer de proteger uma rota não a deixa aberta.
5. **Rotas só de teste** — validação e guard são provados sem publicar uma rota artificial.
6. **OpenAPI público** — mantém o que o legado faz hoje em `/api-docs`.
7. **`type` como URN** — o projeto não tem domínio próprio para hospedar páginas de erro.
8. **Sem `@nestjs/config`** — um provider com Zod cobre a necessidade e mantém um único ponto de leitura do ambiente.

## Riscos
- `prisma migrate dev` pode tentar remover índices parciais ou de trigram — revisar todo SQL gerado e manter o teste que confere esses objetos.
- `verbatimModuleSyntax` e a injeção por tipo exigem cuidado com `import type` — ajustar o `tsconfig` da API sem afrouxar o `strict`.
- O legado grava `last_login_at` sem mexer em `updated_at`; com a trigger, o login passa a atualizar essa data em `users`. Nenhuma regra depende disso.
- O legado avulso ainda recria índices de `products` na subida. É inofensivo até a spec 004, que desliga esse passo.
