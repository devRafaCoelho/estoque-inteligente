# 006 — Design: Módulo de casa e escopo de acesso

## Estilo arquitetural
**Escolha:** camadas.
**Por quê:** são operações curtas sobre três tabelas, com regras de permissão e de estado do convite que cabem em funções do serviço ([ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md)).
**Por que não algo mais simples:** as regras de dono, membro e convite se repetem entre rotas e precisam de um lugar só. **Por que não hexagonal com DDD:** não há integração externa própria nem ciclo de vida complexo; um agregado `Household` acrescentaria cerimônia a meia dúzia de verificações.

## Estrutura

```
apps/api/src/
├── modules/household/
│   ├── household.module.ts
│   ├── household.controller.ts
│   ├── household.service.ts         # casa, membros, saída
│   ├── invite.service.ts            # convites
│   ├── membership.service.ts        # implementa HouseholdScopeResolver
│   ├── household.repository.ts
│   ├── member.repository.ts
│   ├── invite.repository.ts
│   ├── household-data.attacher.ts   # interface (ADR-0022)
│   ├── household.errors.ts
│   └── household.mapper.ts
├── shared/household-scope/
│   ├── household-scope.ts           # tipo e filtros
│   ├── household-scope.resolver.ts  # interface
│   └── household-scope.guard.ts     # guard e @CurrentScope()
└── legacy-bridge/compat/            # transferência de produtos e listas
```

## Modelo de domínio
- **Entidades:** `Household`, `HouseholdMember`, `HouseholdInvite`.
- **Value object:** `HouseholdScope { userId, householdId | null }`, imutável.
- **Invariantes:** uma casa por pessoa; um dono por casa; convite só transita de pendente para aceito, cancelado ou vencido.
- **Eventos de domínio:** nenhum. Os efeitos entre contextos são síncronos e atômicos ([ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md)).

## `HouseholdScope`
Como `shared/` não pode importar módulos, o contrato fica em `shared/household-scope` e `household` fornece a implementação, ligada globalmente na composição da aplicação.

- `HouseholdScopeResolver.resolve(userId)` devolve o escopo; `memberIds(scope)` devolve os participantes.
- `scopeWhere(scope)` gera o filtro do Prisma e `scopeSql(scope, alias)` o trecho parametrizado para `$queryRaw`.
- `@Scoped()` aplica um guard que resolve o escopo uma vez, depois da autenticação, e `@CurrentScope()` o entrega ao controller.
- Repositórios de dados com escopo recebem `HouseholdScope` como primeiro argumento, nunca um `userId` solto.

## Comunicação entre módulos

```mermaid
flowchart LR
  H[household] -->|AccountDirectoryService| A[account]
  A -.->|AccountDeletionHook| H
  H -.->|HouseholdDataAttacher| T[compat: products e shopping_lists]
  C[outros módulos] --> S[shared/household-scope]
  H -.->|implementa| S
```

- `household` depende de `account` para ler nomes e e-mails.
- Para evitar ciclo, `account` expõe um registro `AccountDeletionHook`. `household` se inscreve nele ao iniciar. A exclusão roda os inscritos e a anonimização na mesma transação.
- `HouseholdDataAttacher.attachSoloData(userId, householdId)` tem uma implementação por contexto. A de produtos é assumida por `catalog` na [spec 007](../007-modulo-catalog/spec.md); a de listas, por `shopping` na Etapa 5.
- A remoção das inscrições de push na exclusão usa uma interface transitória equivalente, até a Etapa 6.

## Contratos da API

| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| POST | `/api/households` | `HouseholdCreateRequest` | `201 HouseholdResponse` | 409, 422 | não |
| GET | `/api/households/me` | — | `MyHouseholdResponse` | — | sim |
| PATCH | `/api/households/:id` | `HouseholdUpdateRequest` | `HouseholdResponse` | 403, 404, 422 | sim |
| GET | `/api/households/:id/members` | — | `HouseholdMemberListResponse` | 403 | sim |
| GET | `/api/households/:id/invites` | — | `HouseholdInviteListResponse` | 403 | sim |
| POST | `/api/households/:id/invites` | `HouseholdInviteCreateRequest` | `201 HouseholdInviteCreatedResponse` | 403, 404, 409, 422 | não |
| DELETE | `/api/households/:id/invites/:inviteId` | — | `HouseholdInviteRevokeResponse` | 403, 404, 409 | não |
| POST | `/api/households/invites/accept` | `HouseholdInviteAcceptRequest` | `MyHouseholdResponse` | 403, 404, 409, 410, 422 | não |
| DELETE | `/api/households/:id/members/:userId` | — | `HouseholdMemberRemoveResponse` | 403, 404, 422 | não |
| POST | `/api/households/:id/leave` | — | `HouseholdLeaveResponse` | 403, 422 | não |
| DELETE | `/api/users/me` | — | `AccountDeleteResponse` | 409 | sim (repetir não altera nada) |

Todas exigem autenticação (`401`). Schemas em `packages/contracts/src/household.ts` e `account.ts`, seguindo `householdSchemas.js` e `householdDto.js` do legado. O status `410` ganha título próprio no filtro de erros. A ordem das verificações no aceite é a do legado, porque o web trata `409` e `410` de forma especial.

## Banco
- **Migrations e índices:** nenhum. `idx_household_members_user` atende a resolução do escopo.
- **Transações:** criar casa, convidar, aceitar, sair e excluir conta.
- **Concorrência:**
  - Criar e aceitar tomam um `pg_advisory_xact_lock` pela pessoa e só então conferem se ela já tem casa.
  - Convidar, aceitar, remover e sair travam a linha da casa (`SELECT … FOR UPDATE`), serializando mudanças na mesma casa. A ordem é sempre pessoa e depois casa.
  - Aceitar e cancelar atualizam o convite com a condição de ele ainda estar pendente.
- **Encerramento:** apagar a linha de `households` aciona `ON DELETE SET NULL` em produtos e listas e `CASCADE` em membros e convites.
- **Anonimização:** `first_name` recebe um texto fixo, `email` vira `deleted+<id>@anon.invalid`, os demais campos pessoais e `password_hash` ficam nulos, `status = 'deleted'`.

## Saída do legado
Saem `householdRoutes`, `HouseholdController`, `householdSchemas`, `HouseholdService`, `HouseholdInviteRepository`, `householdDto`, `userRoutes`, `UserController`, `UserService` e os arquivos de conta que só eles usavam. `HouseholdRepository`, `HouseholdMemberRepository` e `resolveScope` ficam. Os casos de `legacy/api/tests/household.test.mjs` são reescritos como testes do módulo antes de o arquivo sair.

## Observabilidade
- **Logs:** `household.created`, `household.invite_created`, `household.invite_accepted`, `household.member_removed`, `household.left`, `household.dissolved`, `account.deleted`, só com ids.
- **Métricas:** Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Permissões, estados do convite, regras de saída e filtros de escopo |
| integration | Transferência atômica, encerramento, anonimização, concorrência real e paridade do escopo com o legado |
| contract | Cada rota contra o processo único |
| browser | Fluxo com duas contas no web local, incluindo o link de convite |

## Conceitos aplicados
- Camadas — `04-arquitetura.md` §3 — organização do módulo.
- Inversão de dependência — `04-arquitetura.md` §2 — `HouseholdScopeResolver` e `AccountDeletionHook`.
- Monolito modular — `04-arquitetura.md` §7 — comunicação por serviço público.
- Recursos e status — `06-api-rest.md` §2, §4 — sub-recursos da casa e uso de `403`, `409` e `410`.
- Autorização por objeto — `06-api-rest.md` §8 — `HouseholdScope`.
- Transações e concorrência — `07-banco-de-dados.md` §5 — locks na criação e no aceite.

## Decisões
1. **Contrato do escopo em `shared/` e implementação em `household`** — respeita as fronteiras e mantém uma única fonte para a regra.
2. **Lock consultivo em vez de índice único em `household_members.user_id`** — garante a regra sem migration que dependa de conferir dados existentes.
3. **Anonimizar em vez de apagar a linha do usuário.** Apagar levaria junto, em cascata, produtos da casa criados por essa pessoa, e é bloqueado se ela for dona de uma casa. O legado só marcava a conta como excluída, o que não atendia a regra de produto 7.
4. **O e-mail fica livre após a exclusão**, consequência da anonimização. Antes, um novo cadastro era recusado.
5. **O histórico de uso individual permanece ligado ao id anonimizado.** Apagá-lo exigiria mexer em todos os contextos ainda legados; pode ser revisto depois da Etapa 6.
6. **Exclusão atômica.** No legado, uma falha no meio podia tirar a pessoa da casa sem excluir a conta.
7. **Id malformado na rota** é tratado como inexistente (`403` para a casa, `404` para membro ou convite). O legado respondia `500`.
8. **`emailError` é sempre `null`**, para não expor mensagens internas. O web não usa esse campo.
9. **Token de conta excluída não cria casa nem aceita convite** (`404`). No legado, um JWT ainda válido podia criar uma casa depois da exclusão.

## Riscos
- Divergência entre o escopo novo e o do legado expor ou esconder dados — teste de paridade com os mesmos cenários.
- Contas excluídas antes desta mudança continuam com dados pessoais — podem ser anonimizadas numa tarefa à parte, se existirem em produção.
- Um JWT de conta excluída continua aceito nas rotas de dados até expirar, como no legado. O web apaga o token ao excluir; a revogação fica para a spec de sessões.
