# apps/api

API em NestJS 12 e TypeScript (pacote `@estoque/api`), criada na [Etapa 2](../../docs/05-roadmap.md#etapa-2--api-nest-esqueleto-transversais-e-strangler-fig).

**Estado atual:** base transversal pronta, sem módulos de negócio e só para uso local. A produção continua na API legada até a [spec 004](../../docs/specs/004-strangler-fig/spec.md).

## Como rodar

Copie `.env.example` para `.env` e use o mesmo `JWT_SECRET` da API legada para aceitar os tokens dela. A configuração é validada na subida; se estiver inválida, o processo encerra citando só os nomes das variáveis.

O `pnpm dev` da raiz sobe esta API junto com o legado e o web.

- Saúde: http://localhost:3002/health
- OpenAPI: http://localhost:3002/api/docs (documento em `/api/docs-json`)

| Comando                            | O que faz                                      |
| ---------------------------------- | ---------------------------------------------- |
| `pnpm --filter @estoque/api dev`   | Sobe só esta API e reinicia a cada mudança     |
| `pnpm --filter @estoque/api build` | Gera o cliente Prisma e compila para `dist/`   |
| `pnpm --filter @estoque/api test`  | Roda os testes sem banco                       |
| `pnpm test:e2e` (na raiz)          | Roda os testes de integração (`*.int.spec.ts`) |

## Organização

| Pasta                   | Responsabilidade                                        |
| ----------------------- | ------------------------------------------------------- |
| `src/shared/config`     | Único ponto de leitura do ambiente; injete `APP_CONFIG` |
| `src/shared/database`   | `PrismaService` e seed dos catálogos                    |
| `src/shared/logging`    | Logs pino e `X-Request-Id`                              |
| `src/shared/errors`     | Filtro RFC 9457 e `DomainErrorRegistry`                 |
| `src/shared/validation` | Validação global com os contratos                       |
| `src/shared/auth`       | Guard JWT global, `@Public()` e `@CurrentUser()`        |
| `src/shared/health`     | `GET /health`                                           |
| `src/shared/openapi`    | Swagger e `@ContractResponse()`                         |
| `prisma`                | Schema, migrations e entrada do seed                    |
| `test`                  | Apoio e rotas usadas só nos testes                      |

Toda rota exige token (documente com `@ApiBearerAuth()`), a menos que tenha `@Public()`. Use `@Body({ schema })` na entrada e `@ContractResponse(schema)` na saída. Para respostas em lista, passe o schema do item.

## Migrations

1. Altere `prisma/schema.prisma`.
2. Gere o SQL sem aplicar: `pnpm --filter @estoque/api exec prisma migrate dev --create-only --name <acao_em_ingles>`.
3. Revise o arquivo gerado em `prisma/migrations/`. Ele não pode remover índices, `CHECK` ou triggers existentes.
4. Aplique com `pnpm db:setup` e rode `pnpm test:e2e`.

Enquanto a API legada usar o banco, siga expand/contract: adicione primeiro e só remova depois que nada mais usar a estrutura antiga.
