# apps/api

API em NestJS 12 e TypeScript (pacote `@estoque/api`), criada na [Etapa 2](../../docs/05-roadmap.md#etapa-2--api-nest-esqueleto-transversais-e-strangler-fig).

**Estado atual:** esqueleto em construção, só para uso local. A produção continua na API legada.

| Comando                            | O que faz                                          |
| ---------------------------------- | -------------------------------------------------- |
| `pnpm --filter @estoque/api dev`   | Sobe a API na porta 3002 e reinicia a cada mudança |
| `pnpm --filter @estoque/api build` | Compila para `dist/`                               |
| `pnpm --filter @estoque/api test`  | Roda os testes com Vitest                          |

O `pnpm dev` da raiz compila `@estoque/contracts` e sobe esta API junto com o legado e o web.
