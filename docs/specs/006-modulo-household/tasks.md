# 006 — Tasks: Módulo de casa e escopo de acesso

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e `pnpm dev`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-079, EI-081 |
| CA-02 | EI-077, EI-079, EI-081 |
| CA-03 | EI-076, EI-079, EI-081 |
| CA-04 | EI-079, EI-081 |
| CA-05 | EI-077, EI-079, EI-081 |
| CA-06 | EI-076, EI-080, EI-081 |
| CA-07 | EI-077, EI-080, EI-081 |
| CA-08 | EI-080, EI-081 |
| CA-09 | EI-077, EI-080, EI-081 |
| CA-10 | EI-079, EI-081 |
| CA-11 | EI-079, EI-081 |
| CA-12 | EI-078 |
| CA-13 | EI-082 |
| CA-14 | EI-076, EI-082 |
| CA-15 | EI-076, EI-081, EI-082, EI-083, EI-085 |
| CA-16 | EI-081 |
| CA-17 | EI-084, EI-085 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-076-household-foundation` | EI-076, EI-077, EI-078 | [#39](https://github.com/devRafaCoelho/estoque-inteligente/pull/39) |
| `feat/ei-079-household-routes` | EI-079, EI-080, EI-081 | [#40](https://github.com/devRafaCoelho/estoque-inteligente/pull/40) |
| `feat/ei-082-account-deletion` | EI-082, EI-083, EI-084 | [#41](https://github.com/devRafaCoelho/estoque-inteligente/pull/41) |
| `docs/ei-085-close-household` | EI-085 | [#42](https://github.com/devRafaCoelho/estoque-inteligente/pull/42) |

---

## Fundação

- [x] **EI-076. Definir os contratos de casa e de exclusão de conta**
  - **Atende:** CA-03, CA-06, CA-14, CA-15 (RF-02, RF-05, RN-05, RNF-01, RF-11, RN-10, RF-12, RN-01)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** As rotas de casa não têm schemas compartilhados.
  - **Onde:** `packages/contracts/src/household.ts` (novo); `account.ts` e `index.ts` (alterar).
  - **Fix:** Criar os schemas da tabela de contratos do design, com os limites do Joi e respostas tolerantes.
  - **Precedente:** `packages/contracts/src/account.ts`.
  - **Conceito:** —
  - **Aceite:** Todos os contratos existem.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/household.spec.ts` (criar) + cenários:
    1. Dado um nome com espaços nas pontas quando validado então passa sem eles.
    2. Dado um convite com `tokenHash` quando serializado então o campo some.
  - **Done:** `packages/contracts/src/household.ts` e `AccountDeleteResponse` em `account.ts`.
  - **Resultado:** pass — `household.spec.ts` (6/6). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-077. Persistir casas, membros e convites**
  - **Atende:** CA-02, CA-05, CA-07, CA-09 (RF-01, RN-02, RNF-03, RF-04, RNF-04, RF-06, RN-04, RF-07)
  - **Camada:** api
  - **Depende de:** EI-076
  - **Problema:** Faltam os repositórios do módulo e os locks previstos no design.
  - **Onde:** `apps/api/src/modules/household/` (novo: `household.repository.ts`, `member.repository.ts`, `invite.repository.ts`, `household.mapper.ts`, `household.errors.ts`).
  - **Fix:** Implementar os repositórios na transação corrente, o lock consultivo por pessoa, o lock da casa e transições condicionadas do convite. Tratar id malformado como inexistente.
  - **Precedente:** `legacy/api/src/repositories/Household*.js`.
  - **Conceito:** Transações e concorrência — `07-banco-de-dados.md` §5
  - **Aceite:** Os locks serializam operações e um convite só transita uma vez.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/household/household.repository.int.spec.ts` (criar) + cenários:
    1. Dado dois aceites simultâneos do mesmo convite então só um passa.
    2. Dado membros de uma casa quando listados então o dono vem primeiro.
  - **Done:** Repositórios de casa, membros e convites, mapper, erros e `shared/database/uuid.ts`.
  - **Resultado:** pass — `household.repository.int.spec.ts` (7/7). Gate: `pnpm verify` passou.
  - **Achados:** A busca de convite por e-mail usa `in` com modo insensível, porque a igualdade insensível do Prisma vira `ILIKE` e trataria `_` como curinga.
  - **Aprendizado:** `HouseholdRepository.lockUser` usa `pg_advisory_xact_lock` porque ainda não existe linha de vínculo para travar; `lock` trava a linha da casa. `InviteRepository.accept` atualiza com a condição de convite pendente, então só uma de duas chamadas simultâneas passa.

- [x] **EI-078. Criar o HouseholdScope compartilhado**
  - **Atende:** CA-12 (RF-10, RN-08, RNF-05)
  - **Camada:** api
  - **Depende de:** EI-077
  - **Problema:** Os módulos novos não têm como saber o escopo de acesso.
  - **Onde:** `apps/api/src/shared/household-scope/` e `apps/api/src/modules/household/membership.service.ts` (novos); `app.module.ts` (alterar).
  - **Fix:** Definir `HouseholdScope`, `scopeWhere`, `scopeSql`, `HouseholdScopeResolver`, `@Scoped()` e `@CurrentScope()`, com a implementação ligada globalmente.
  - **Precedente:** `legacy/api/src/utils/resolveScope.js`.
  - **Conceito:** Autorização por objeto — `06-api-rest.md` §8; Inversão de dependência — `04-arquitetura.md` §2
  - **Aceite:** O escopo coincide com o do legado e é resolvido uma vez por requisição.
  - **Validação:** integration
  - **Teste:** `apps/api/src/shared/household-scope/household-scope.spec.ts` e `apps/api/test/household-scope.int.spec.ts` (criar) + cenários:
    1. Dado pessoas individuais e em casas quando o escopo é aplicado então seleciona os mesmos registros do legado.
    2. Dado uma requisição então o escopo é resolvido uma vez.
  - **Done:** `shared/household-scope/` e `MembershipService`, ligado globalmente em `AppModule`.
  - **Resultado:** pass — `household-scope.spec.ts` (5/5) e `household-scope.int.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `scopeWhere` e `scopeSql` centralizam a autorização por objeto, e os repositórios recebem o escopo em vez de um `userId` solto. A interface `HouseholdScopeResolver` fica em `shared/` e `household` a implementa, invertendo a dependência para `shared/` não importar módulos.

## API

- [x] **EI-079. Implementar casa, membros e saída**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-05, CA-10, CA-11 (RF-01, RN-03, RN-02, RNF-03, RF-02, RF-03, RN-04, RF-04, RNF-04, RF-08, RN-06, RN-07, RF-09)
  - **Camada:** api
  - **Depende de:** EI-078
  - **Problema:** As regras da casa só existem no legado.
  - **Onde:** `apps/api/src/modules/household/household.service.ts`, `household-data.attacher.ts` e `apps/api/src/legacy-bridge/compat/` (novos).
  - **Fix:** Portar criação com transferência atômica, consulta, renomeação, listagem, remoção e saída, usando o `AccountDirectoryService`.
  - **Precedente:** `legacy/api/src/services/HouseholdService.js`.
  - **Conceito:** Camadas — `04-arquitetura.md` §3; Monolito modular — `04-arquitetura.md` §7
  - **Aceite:** As regras passam em testes unitários e a transferência é atômica.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/household/household.service.spec.ts` e `apps/api/test/household.service.int.spec.ts` (criar) + cenários:
    1. Dado uma falha na transferência quando crio a casa então nada é gravado.
    2. Dado o dono com membros quando tenta sair então é recusado.
  - **Done:** `HouseholdService`, `HouseholdDataAttacher` e as implementações transitórias de produtos e listas.
  - **Resultado:** pass — `household.service.spec.ts` (8/8) e `household.service.int.spec.ts` (1/1). Gate: `pnpm verify` passou.
  - **Achados:** O teste de integração ficou em `apps/api/test/`, porque usa o repositório de conta e a implementação transitória.
  - **Aprendizado:** As permissões ficam em `household.access.ts`, usadas pelos dois serviços, e o controller só traduz HTTP. `HouseholdService` lê nomes e e-mails pelo `AccountDirectoryService`, o serviço público de `account`, sem tocar na tabela `users`.

- [x] **EI-080. Implementar os convites**
  - **Atende:** CA-06, CA-07, CA-08, CA-09 (RF-05, RN-05, RNF-01, RF-06, RN-04, RF-07, RN-02, RNF-03)
  - **Camada:** api
  - **Depende de:** EI-079
  - **Problema:** O fluxo de convites só existe no legado.
  - **Onde:** `apps/api/src/modules/household/invite.service.ts` (novo); `apps/api/src/shared/errors/problem.ts` (alterar).
  - **Fix:** Portar criação, listagem, cancelamento e aceite na mesma ordem de verificações do legado. Dar título próprio ao `410`.
  - **Precedente:** `legacy/api/src/services/HouseholdService.js` (linhas 150–355).
  - **Conceito:** Recursos e status — `06-api-rest.md` §2, §4
  - **Aceite:** Os casos de `legacy/api/tests/household.test.mjs` estão cobertos.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/household/invite.service.spec.ts` (criar) + cenários:
    1. Dado um convite vencido quando aceito então o erro é de convite expirado.
    2. Dado outra conta quando aceita então o acesso é negado.
  - **Done:** `InviteService`, e-mail de convite e título próprio para `410`.
  - **Resultado:** pass — `invite.service.spec.ts` (8/8). Gate: `pnpm verify` passou.
  - **Achados:** O ramo do legado para quem já era membro da mesma casa era inalcançável, porque a verificação anterior já recusava quem tem casa; não foi portado.
  - **Aprendizado:** `requireAcceptable` distingue convite inexistente (404), já usado (409) e cancelado ou vencido (410). Membros e convites são sub-recursos em `/api/households/:id`.

- [x] **EI-081. Migrar as rotas de casa**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-05, CA-06, CA-07, CA-08, CA-09, CA-10, CA-11, CA-15, CA-16 (RF-01, RN-03, RN-02, RNF-03, RF-02, RF-03, RN-04, RF-04, RNF-04, RF-05, RN-05, RNF-01, RF-06, RF-07, RF-08, RN-06, RN-07, RF-09, RF-12, RN-01, RNF-02)
  - **Camada:** api
  - **Depende de:** EI-080
  - **Problema:** As dez rotas de `/api/households` seguem no legado.
  - **Onde:** `apps/api/src/modules/household/household.controller.ts` (novo); `legacy/api/src/routes/index.js` e `householdRoutes.js` (alterar).
  - **Fix:** Expor as rotas com contratos e eventos de log e removê-las do legado.
  - **Precedente:** `apps/api/src/modules/account/users.controller.ts`.
  - **Conceito:** —
  - **Aceite:** Todas as rotas vêm do Nest dentro do contrato.
  - **Validação:** contract
  - **Teste:** `apps/api/test/household.int.spec.ts` (criar) + cenários:
    1. Dado duas criações simultâneas então uma recebe `409`.
    2. Dado dois aceites simultâneos da mesma pessoa então ela entra numa só casa.
    3. Dado um convite criado e aceito então os logs não trazem token nem e-mail.
  - **Done:** `HouseholdController` com as dez rotas; `householdRoutes.js` removido do legado.
  - **Resultado:** pass — `household.int.spec.ts` (9/9). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

## Exclusão de conta e limpeza

- [x] **EI-082. Migrar a exclusão de conta com anonimização**
  - **Atende:** CA-13, CA-14, CA-15 (RF-11, RN-09, RN-10, RF-12, RN-01)
  - **Camada:** api
  - **Depende de:** EI-081
  - **Problema:** A exclusão segue no legado e não anonimiza os dados.
  - **Onde:** `apps/api/src/modules/account/account-deletion.service.ts` e `account-deletion.hook.ts` (novos); `users.controller.ts`, `household.module.ts`, `legacy-bridge/compat/` e `apps/api/test/account-profile.int.spec.ts` (alterar).
  - **Fix:** Criar o registro de hooks, inscrever a saída da casa, ligar a remoção de push ao registro e anonimizar tudo numa transação.
  - **Precedente:** `legacy/api/src/services/UserService.js`.
  - **Conceito:** Inversão de dependência — `04-arquitetura.md` §2
  - **Aceite:** A exclusão é atômica e idempotente.
  - **Validação:** contract
  - **Teste:** `apps/api/test/account-deletion.int.spec.ts` (criar) + cenários:
    1. Dado um dono com membros quando exclui a conta então recebe `409`.
    2. Dado um membro quando exclui a conta então sai da casa e é anonimizado.
  - **Done:** `AccountDeletionService`, registro `AccountDeletionHooks`, hook de `household` e remoção transitória de push.
  - **Resultado:** pass — `account-deletion.int.spec.ts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** `account` passou a exportar também o registro de hooks, e o teste que exigia um único export foi ajustado. O teste que esperava a exclusão no legado deu lugar à conferência de rota migrada. Criar casa com token de conta excluída agora responde 404 (decisão 9 do design).
  - **Aprendizado:** `account` define `AccountDeletionHook` e `household` se inscreve em `HouseholdModule.onModuleInit`. Assim `account` aciona a saída da casa na mesma transação sem depender de `household`.

- [x] **EI-083. Remover o código de casa e de conta que sobrou no legado**
  - **Atende:** CA-15 (RF-12, RN-01)
  - **Camada:** api
  - **Depende de:** EI-082
  - **Problema:** Arquivos legados sem uso continuam no repositório.
  - **Onde:** `legacy/api/src/` e `legacy/api/tests/household.test.mjs` (alterar).
  - **Fix:** Apagar os arquivos listados no design, mantendo o necessário para `resolveScope`.
  - **Precedente:** EI-072.
  - **Conceito:** —
  - **Aceite:** O legado sobe e seus testes passam.
  - **Validação:** integration
  - **Teste:** `pnpm test:e2e` + cenários:
    1. Dado o código removido quando rodo os testes então tudo passa.
  - **Done:** Removidos os arquivos de casa e de conta sem uso no legado, incluindo `UserAuthIdentityRepository` e `household.test.mjs`.
  - **Resultado:** pass — `pnpm test:e2e` passou (105 testes de integração e 25 verificações de fluxo). Gate: `pnpm verify` passou.
  - **Achados:** `userDto.js` ficou porque o teste de paridade de `UserRepository` ainda o usa. `UserRepository` continua em uso por outros serviços.
  - **Aprendizado:** —

- [x] **EI-084. Validar o fluxo da casa no web local**
  - **Atende:** CA-17 (RN-01)
  - **Camada:** api
  - **Depende de:** EI-083
  - **Problema:** Falta provar o fluxo com duas contas no web legado.
  - **Onde:** Web em `localhost:5173` com `pnpm dev`.
  - **Fix:** Percorrer criação, convite, aceite, estoque compartilhado, remoção e saída.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Tudo funciona sem alterações em `apps/web`.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador:
    1. Dado duas contas quando percorro o fluxo da casa então cada passo funciona.
  - **Done:** Fluxo percorrido no web local com duas contas, sem alterações em `apps/web`.
  - **Resultado:** pass — A dona criou e renomeou a casa e gerou o convite; a outra conta aceitou pelo link e viu o estoque compartilhado. Depois da remoção, o estoque sumiu para ela. A saída da dona encerrou a casa e manteve o produto. Gate: `pnpm verify` passou.
  - **Achados:** O web não tem tela para excluir a conta, então esse passo saiu do roteiro e a rota ficou coberta pelo teste de contrato.
  - **Aprendizado:** —

## Fechamento

- [x] **EI-085. Documentar o módulo de casa e fechar a spec**
  - **Atende:** CA-15, CA-17 (RF-12, RN-01)
  - **Camada:** api
  - **Depende de:** EI-084
  - **Problema:** A documentação precisa refletir o módulo novo.
  - **Onde:** `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/specs/README.md`, `apps/api/README.md` e `spec.md` (alterar).
  - **Fix:** Atualizar a documentação e marcar a spec como concluída.
  - **Precedente:** EI-075.
  - **Conceito:** —
  - **Aceite:** Docs atualizados.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos:
    1. Dado os documentos então citam o módulo `household` e o `HouseholdScope`.
  - **Done:** Documentação atualizada e spec 006 concluída.
  - **Resultado:** pass — `docs/00-status-atual.md`, `docs/02-arquitetura.md` e `apps/api/README.md` citam o módulo `household` e o `HouseholdScope`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Todas as rotas de casa num único PR** — os locks só protegem se nenhuma escrita de casa continuar no legado.
2. **Exclusão de conta logo depois** — depende do hook implementado por `household`.
3. **Testes legados reescritos antes da remoção** — os casos de `household.test.mjs` entram em EI-079 e EI-080.

## Fora de escopo
- Transferência de posse e várias casas por pessoa.
- Entrega real do convite por e-mail.
- Exclusão física do histórico de uso.

## Follow-ups
- [>] **Substituir a transferência transitória de listas** — Etapa 5 (origem EI-079).
- [>] **Substituir a remoção transitória de inscrições de push** — Etapa 6 (origem EI-082).
- [>] **Oferecer a exclusão de conta no web** — hoje a rota existe, mas nenhuma tela a chama (origem EI-084). Adiado para a conversão das telas de conta na Etapa 7, porque o web legado não recebe funcionalidades novas.
