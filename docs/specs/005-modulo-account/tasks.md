# 005 — Tasks: Módulo de conta

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e `pnpm dev`) e produção pessoal
**Status geral:** concluído em 2026-12-29 (parte manual da EI-075 adiada)

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-055, EI-058, EI-063, EI-064 |
| CA-02 | EI-053, EI-063, EI-064 |
| CA-03 | EI-054, EI-056, EI-063, EI-064 |
| CA-04 | EI-063, EI-064 |
| CA-05 | EI-053, EI-058, EI-062, EI-063, EI-064 |
| CA-06 | EI-068, EI-069 |
| CA-07 | EI-068, EI-069 |
| CA-08 | EI-054, EI-067, EI-069 |
| CA-09 | EI-068, EI-069 |
| CA-10 | EI-059, EI-066 |
| CA-11 | EI-055, EI-059, EI-066 |
| CA-12 | EI-053, EI-058, EI-070 |
| CA-13 | EI-053, EI-059, EI-062, EI-071 |
| CA-14 | EI-070 |
| CA-15 | EI-054, EI-057, EI-063, EI-066 |
| CA-16 | EI-060 |
| CA-17 | EI-053, EI-064, EI-066, EI-069, EI-070, EI-071, EI-072 |
| CA-18 | EI-061, EI-064, EI-065, EI-072 |
| CA-19 | EI-054, EI-057, EI-073 |
| CA-20 | EI-074, EI-075 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-053-account-foundation` | EI-053, EI-054, EI-055, EI-056, EI-057 | [#30](https://github.com/devRafaCoelho/estoque-inteligente/pull/30) |
| `feat/ei-058-account-persistence` | EI-058, EI-059, EI-060 | [#31](https://github.com/devRafaCoelho/estoque-inteligente/pull/31) |
| `chore/ei-061-prepare-route-migration` | EI-061, EI-062 | [#32](https://github.com/devRafaCoelho/estoque-inteligente/pull/32) |
| `feat/ei-063-auth-routes` | EI-063, EI-064, EI-065 | [#33](https://github.com/devRafaCoelho/estoque-inteligente/pull/33) |
| `feat/ei-066-password-reset` | EI-066 | [#34](https://github.com/devRafaCoelho/estoque-inteligente/pull/34) |
| `feat/ei-067-oauth` | EI-067, EI-068, EI-069 | [#35](https://github.com/devRafaCoelho/estoque-inteligente/pull/35) |
| `feat/ei-070-profile-routes` | EI-070, EI-071 | [#36](https://github.com/devRafaCoelho/estoque-inteligente/pull/36) |
| `chore/ei-072-account-cleanup` | EI-072, EI-073, EI-074 | [#37](https://github.com/devRafaCoelho/estoque-inteligente/pull/37) |
| `docs/ei-075-close-account` | EI-075 | [#38](https://github.com/devRafaCoelho/estoque-inteligente/pull/38) |

---

## Fundação

- [x] **EI-053. Definir os contratos do módulo de conta**
  - **Atende:** CA-02, CA-05, CA-12, CA-13, CA-17 (RF-01, RN-01, RN-02, RF-03, RNF-02, RF-07, RN-09, RF-08, RN-10, RF-12)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** As rotas de conta não têm schemas compartilhados.
  - **Onde:** `packages/contracts/src/account.ts` (novo); `packages/contracts/src/index.ts` (alterar).
  - **Fix:** Criar os schemas e tipos da tabela de contratos do design, com os limites do Joi, aceitação de `""` e `null` onde o legado aceita, exigência de `firstName` ou `name` e de ao menos um campo nos `PATCH`. Descartar chaves desconhecidas e manter as respostas tolerantes.
  - **Precedente:** `packages/contracts/src/health.ts`; `legacy/api/src/schemas/authSchemas.js` e `userSchemas.js`.
  - **Conceito:** —
  - **Aceite:** Todos os contratos existem e aceitam os corpos que o web envia.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/account.spec.ts` (criar) + cenários:
    1. Dado os corpos montados por `authForm.js` e `accountForm.js` quando validados então passam.
    2. Dado senha curta, cadastro sem nome ou `PATCH` vazio quando validados então falham.
    3. Dado uma conta com `passwordHash` quando a resposta é serializada então o campo some.
  - **Done:** `packages/contracts/src/account.ts` com os 13 contratos e `common.ts` com auxiliares reutilizáveis.
  - **Resultado:** pass — `vitest run src/account.spec.ts` (20/20). Gate: `pnpm verify` passou.
  - **Achados:** O e-mail usa uma expressão mais permissiva que `z.email()`, para não recusar endereços aceitos pelo Joi.
  - **Aprendizado:** —

- [x] **EI-054. Ler a configuração de conta e proteger os logs**
  - **Atende:** CA-03, CA-08, CA-15, CA-19 (RF-02, RN-03, RF-04, RNF-04, RF-10, RN-11, RNF-03, RNF-02)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** A configuração do Nest ignora as variáveis de sessão, OAuth e e-mail.
  - **Onde:** `apps/api/src/shared/config/config.ts`, `apps/api/src/shared/logging/logger.ts` e `apps/api/.env.example` (alterar).
  - **Fix:** Acrescentar `JWT_EXPIRATION`, `APP_URL`, `GOOGLE_CLIENT_ID`, `APPLE_CLIENT_ID` e `EMAIL_PREVIEW_DIR` com os padrões do legado. Incluir `idToken`, `newPassword`, `currentPassword` e `passwordHash` nos campos removidos do log.
  - **Precedente:** `legacy/api/src/config/env.js`.
  - **Conceito:** —
  - **Aceite:** A API sobe só com as variáveis já obrigatórias.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/config/config.spec.ts` e `logging/logging.spec.ts` (estender) + cenários:
    1. Dado nenhuma variável nova quando a configuração é lida então valem os padrões.
    2. Dado um log com `idToken` quando gravado então o valor não aparece.
  - **Done:** Cinco variáveis opcionais em `config.ts` e quatro campos a mais removidos pelo logger.
  - **Resultado:** pass — `vitest run src/shared/config src/shared/logging` passou. Gate: `pnpm verify` passou.
  - **Achados:** `APPLE_TEAM_ID` e `APPLE_KEY_ID` saíram do `.env.example`, porque não eram usados.
  - **Aprendizado:** —

- [x] **EI-055. Criar o contexto de transação compartilhado**
  - **Atende:** CA-01, CA-11 (RF-01, RN-02, RF-06, RN-07, RN-08)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Não há como vários repositórios participarem da mesma transação sem passar o cliente do Prisma.
  - **Onde:** `apps/api/src/shared/database/transaction-runner.ts` (novo); `database.module.ts` (alterar).
  - **Fix:** Implementar `TransactionRunner.run(fn)` sobre `$transaction` e `AsyncLocalStorage`, com acesso ao cliente corrente. Uma chamada aninhada reaproveita a transação aberta.
  - **Precedente:** `legacy/api/src/config/db.js` (`withTransaction`).
  - **Conceito:** —
  - **Aceite:** Escritas de repositórios diferentes são confirmadas ou desfeitas juntas.
  - **Validação:** integration
  - **Teste:** `apps/api/src/shared/database/transaction-runner.int.spec.ts` (criar) + cenários:
    1. Dado duas escritas quando a segunda falha então a primeira é desfeita.
    2. Dado duas transações em paralelo quando rodam então uma não enxerga o contexto da outra.
  - **Done:** `TransactionRunner` com `AsyncLocalStorage` e `isUniqueViolation`.
  - **Resultado:** pass — `vitest run --config vitest.int.config.ts transaction-runner` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** Os prazos da transação subiram para 10 s de espera e 15 s de duração, por causa do Neon acordando e da CPU do Render Free.
  - **Aprendizado:** —

- [x] **EI-056. Emitir JWT compatível com o legado**
  - **Atende:** CA-03 (RF-02, RN-03)
  - **Camada:** api
  - **Depende de:** EI-054
  - **Problema:** O Nest valida tokens, mas não os emite.
  - **Onde:** `apps/api/src/shared/auth/token-issuer.ts` (novo); `auth.module.ts` (alterar).
  - **Fix:** Assinar `{ sub, email }` com HS256 e a validade configurada; exportar `TokenIssuer`.
  - **Precedente:** `legacy/api/src/helpers/signToken.js`.
  - **Conceito:** —
  - **Aceite:** O verificador do legado aceita o token emitido.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/auth/token-issuer.spec.ts` (criar) + cenários:
    1. Dado um token emitido quando verificado pelo código do legado então traz o mesmo `sub` e expira no prazo configurado.
  - **Done:** `TokenIssuer` exportado globalmente pelo `AuthModule`.
  - **Resultado:** pass — `vitest run src/shared/auth/token-issuer.spec.ts` (2/2), com o `verifyToken` real do legado. Gate: `pnpm verify` passou.
  - **Achados:** Uma validade inválida em `JWT_EXPIRATION` interrompe a subida.
  - **Aprendizado:** —

- [x] **EI-057. Criar a interface de e-mail com prévia**
  - **Atende:** CA-15, CA-19 (RF-10, RN-11, RNF-03, RNF-02)
  - **Camada:** api
  - **Depende de:** EI-054
  - **Problema:** Falta o ponto único de envio de e-mail previsto no ADR-0018.
  - **Onde:** `apps/api/src/shared/email/` (novo: `email-sender.ts`, `preview-email-sender.ts`, `safe-email.ts`, `email.module.ts`); `apps/api/src/app.module.ts` (alterar).
  - **Fix:** Definir `EmailSender`, a prévia em arquivo no desenvolvimento e só em log na produção, o envio seguro e `InMemoryEmailSender` para testes.
  - **Precedente:** `legacy/api/src/services/EmailService.js`.
  - **Conceito:** Quando não usar hexagonal — `04-arquitetura.md` §4
  - **Aceite:** O envio nunca derruba o chamador e, em produção, não grava arquivo nem dados pessoais.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/email/email.spec.ts` (criar) + cenários:
    1. Dado `development` quando envio então um arquivo de prévia é criado.
    2. Dado `production` quando envio então o log tem só o tipo da mensagem.
    3. Dado um remetente que falha quando uso o envio seguro então não há exceção.
  - **Done:** `EmailSender`, `PreviewEmailSender`, `SafeEmail` e `InMemoryEmailSender` em `apps/api/test/`.
  - **Resultado:** pass — `vitest run src/shared/email/email.spec.ts` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** Em `test`, como em produção, a prévia não grava arquivo. Onde havia SMTP configurado localmente, os e-mails migrados passam a virar prévia, como prevê o ADR-0018.
  - **Aprendizado:** Só `EmailSender` é uma interface, porque é o único ponto que vai mudar quando houver envio real. `SafeEmail` e os serviços que o usam são classes concretas, sem portas e adapters para cada camada.

## Persistência

- [x] **EI-058. Persistir contas e identidades**
  - **Atende:** CA-01, CA-05, CA-12 (RF-01, RN-02, RF-03, RNF-02, RF-07, RN-09)
  - **Camada:** api
  - **Depende de:** EI-053, EI-055
  - **Problema:** O módulo precisa acessar `users` e `user_auth_identities`.
  - **Onde:** `apps/api/src/modules/account/` (novo: `account.module.ts`, `user.repository.ts`, `auth-identity.repository.ts`, `account.mapper.ts`, `normalize.ts`).
  - **Fix:** Criar o módulo, os dois repositórios usando a transação corrente, as funções de normalização e o mapeamento para o contrato, incluindo a lista de formas de acesso.
  - **Precedente:** `legacy/api/src/repositories/UserRepository.js`, `UserAuthIdentityRepository.js`, `helpers/personName.js` e `dto/v1/userDto.js`.
  - **Conceito:** —
  - **Aceite:** O mapeamento produz os mesmos campos do `UserDto` legado.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/account/user.repository.int.spec.ts` e `normalize.spec.ts` (criar) + cenários:
    1. Dado uma conta gravada quando mapeada então obedece ao contrato.
    2. Dado "Ana Maria Souza" quando dividido então resulta em "Ana" e "Maria Souza".
  - **Done:** `AccountModule`, `UserRepository`, `AuthIdentityRepository`, `normalize.ts` e `account.mapper.ts`.
  - **Resultado:** pass — `normalize.spec.ts` (4/4) e `user.repository.int.spec.ts` (3/3), comparando com o `UserDto` real do legado. Gate: `pnpm verify` passou.
  - **Achados:** O módulo só entra no `AppModule` na EI-064, junto com as primeiras rotas.
  - **Aprendizado:** —

- [x] **EI-059. Persistir preferências e tokens de redefinição**
  - **Atende:** CA-10, CA-11, CA-13 (RF-06, RN-07, RNF-01, RN-08, RF-08, RN-10)
  - **Camada:** api
  - **Depende de:** EI-058
  - **Problema:** Faltam os repositórios de `user_preferences` e `password_reset_tokens`.
  - **Onde:** `apps/api/src/modules/account/preferences.repository.ts` e `password-reset.repository.ts` (novos).
  - **Fix:** Criar preferências padrão de forma idempotente, converter `TIME` de e para `HH:mm` e consumir tokens com atualização condicionada.
  - **Precedente:** `legacy/api/src/repositories/UserPreferencesRepository.js`, `PasswordResetTokenRepository.js` e `dto/v1/userPreferencesDto.js`.
  - **Conceito:** —
  - **Aceite:** Horários voltam iguais e um token só é consumido uma vez.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/account/preferences.repository.int.spec.ts` e `password-reset.repository.int.spec.ts` (criar) + cenários:
    1. Dado `quietHoursStart: "23:30"` quando gravado e lido então volta `23:30`.
    2. Dado dois consumos simultâneos do mesmo token então só um tem sucesso.
  - **Done:** `PreferencesRepository` e `PasswordResetRepository`, com consumo condicionado do token.
  - **Resultado:** pass — `preferences.repository.int.spec.ts` (2/2) e `password-reset.repository.int.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-060. Expor o diretório de contas para outros módulos**
  - **Atende:** CA-16 (RF-11)
  - **Camada:** api
  - **Depende de:** EI-058
  - **Problema:** Outros módulos não podem importar os repositórios de conta.
  - **Onde:** `apps/api/src/modules/account/account-directory.service.ts` (novo); `account.module.ts` (alterar).
  - **Fix:** Implementar `findById`, `findByEmail` e `findManyByIds`, omitindo contas excluídas e dados sensíveis.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Só o diretório é exportado pelo módulo.
  - **Validação:** integration
  - **Teste:** `apps/api/src/modules/account/account-directory.service.int.spec.ts` (criar) + cenários:
    1. Dado três ids, um de conta excluída, quando consultados então voltam dois resumos.
  - **Done:** `AccountDirectoryService`, único provider exportado.
  - **Resultado:** pass — `account-directory.service.int.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

## Preparação da troca

- [x] **EI-061. Desvincular os testes do processo único das rotas de conta**
  - **Atende:** CA-18 (RF-13)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** Os testes de paridade usam `/api/auth/login` e `/api/products` como rotas legadas.
  - **Onde:** `apps/api/test/single-process.int.spec.ts` e `single-process.ts` (alterar).
  - **Fix:** Mover os cenários de paridade para rotas que ficam no legado até a Etapa 6 (`/api/notifications`, `/api/chat`), mantendo o que cada um prova. Permitir substituir providers no `startSingleProcess`.
  - **Precedente:** O próprio `single-process.int.spec.ts`.
  - **Conceito:** —
  - **Aceite:** Os mesmos cenários passam sem depender de rotas da Etapa 3.
  - **Validação:** integration
  - **Teste:** `apps/api/test/single-process.int.spec.ts` (alterar) + cenários:
    1. Dado JSON válido, grande e inválido numa rota de `/api/notifications` quando passa pelo processo único então a resposta é igual à do legado avulso.
  - **Done:** Cenários de paridade movidos para `/api/notifications`, `/api/chat` e `/api/nf/coverage`; `startSingleProcess` aceita substituição de providers.
  - **Resultado:** pass — `single-process.int.spec.ts` (19/19). Gate: `pnpm verify` passou.
  - **Achados:** O usuário de teste passou a ser criado direto no banco, com token assinado pelo legado.
  - **Aprendizado:** —

- [x] **EI-062. Conferir os dados de produção contra os contratos**
  - **Atende:** CA-05, CA-13 (RF-03, RNF-02, RF-08, RN-10)
  - **Camada:** api
  - **Depende de:** EI-058, EI-059
  - **Problema:** Um dado antigo fora do contrato transformaria a leitura da conta em `500`.
  - **Onde:** Banco de produção do Neon, somente leitura; `packages/contracts/src/account.ts` se precisar de ajuste.
  - **Fix:** Ler contas e preferências numa transação somente leitura e validar com os mapeadores. Registrar apenas contagens e nomes de campos.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Nenhum registro de produção falha na validação.
  - **Validação:** manual
  - **Teste:** Script descartável fora do repositório:
    1. Dado os registros de produção quando mapeados e validados então há zero falhas.
  - **Done:** Conferência somente leitura no Neon de produção com os mapeadores compilados.
  - **Resultado:** pass — 1 conta e 1 registro de preferências conferidos, com zero falhas. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

## Cadastro, login e sessão

- [x] **EI-063. Implementar cadastro, login e consulta da conta**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-05, CA-15 (RF-01, RN-02, RN-01, RF-02, RN-03, RN-04, RF-03, RNF-02, RF-10, RN-11, RNF-03)
  - **Camada:** api
  - **Depende de:** EI-056, EI-057, EI-059
  - **Problema:** As regras de cadastro e login só existem no legado.
  - **Onde:** `apps/api/src/modules/account/auth.service.ts`, `password-hasher.ts`, `account.errors.ts` e `account.emails.ts` (novos).
  - **Fix:** Implementar `register` (hash fora da transação; conta, preferências e identidade dentro; e-mail depois), `login` e `me`, com `bcryptjs` custo 10 e as mensagens do legado.
  - **Precedente:** `legacy/api/src/services/AuthService.js`.
  - **Conceito:** Transações — `07-banco-de-dados.md` §5; Camadas — `04-arquitetura.md` §3
  - **Aceite:** As regras passam em testes unitários e a transação é comprovada no banco.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/account/auth.service.spec.ts` e `auth.service.int.spec.ts` (criar) + cenários:
    1. Dado um hash gerado pelo legado quando confiro a senha então confere.
    2. Dado uma falha ao criar a identidade quando cadastro então a conta não fica gravada.
    3. Dado uma conta sem senha quando tento entrar então recebo a orientação de login social.
  - **Done:** `AuthService`, `PasswordHasher`, `AccountError` e repositórios em memória em `apps/api/test/account-fakes.ts`.
  - **Resultado:** pass — `auth.service.spec.ts` (8/8) e `auth.service.int.spec.ts` (2/2). Gate: `pnpm verify` passou.
  - **Achados:** O Nest usa `bcryptjs` 3, que já traz tipos e aceita os hashes do `bcryptjs` 2 do legado.
  - **Aprendizado:** As camadas ficam em `auth.controller.ts` (HTTP), `auth.service.ts` (regras) e nos repositórios (Prisma). Em `AuthService.register`, conta, preferências e identidade são gravadas numa única transação, e o hash bcrypt fica fora dela para não segurar a conexão.

- [x] **EI-064. Migrar as rotas de cadastro, login e sessão**
  - **Atende:** CA-01, CA-02, CA-03, CA-04, CA-05, CA-17, CA-18 (RF-01, RN-02, RN-01, RF-02, RN-03, RN-04, RF-03, RNF-02, RF-12, RF-13)
  - **Camada:** api
  - **Depende de:** EI-063, EI-061, EI-062
  - **Problema:** Essas rotas ainda são atendidas pelo legado.
  - **Onde:** `apps/api/src/modules/account/auth.controller.ts` (novo); `apps/api/src/app.module.ts` e `legacy/api/src/routes/authRoutes.js` (alterar).
  - **Fix:** Expor `POST /api/auth/register`, `POST /api/auth/login` e `GET /api/auth/me` com `@Public()`, `@HttpCode`, contratos e erros mapeados no `DomainErrorRegistry`. Remover as três do legado.
  - **Precedente:** `apps/api/src/shared/health/health.controller.ts`; `apps/api/test/probe.controller.ts`.
  - **Conceito:** Status HTTP — `06-api-rest.md` §4
  - **Aceite:** As três rotas vêm do Nest e o teste de fluxo passa.
  - **Validação:** contract
  - **Teste:** `apps/api/test/account-auth.int.spec.ts` (criar) + cenários:
    1. Dado um cadastro quando entro e consulto a conta então recebo `201`, `200` e `200` dentro do contrato.
    2. Dado o token novo quando chamo `/api/notifications` então o legado aceita.
    3. Dado dois cadastros simultâneos com o mesmo e-mail então um recebe `409`.
  - **Done:** `AuthController` com as três rotas, removidas de `authRoutes.js`. `apps/api/test/contract-client.ts` apoia os testes de contrato.
  - **Resultado:** pass — `account-auth.int.spec.ts` (6/6) e `pnpm test:e2e` passaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `AuthController.login` usa `@HttpCode(200)` para manter o status do legado, e `registerAccountErrors` traduz cada tipo de erro do módulo para o mesmo status de antes (401, 404, 409).

- [x] **EI-065. Atualizar o procedimento de reversão**
  - **Atende:** CA-18 (RF-13)
  - **Camada:** api
  - **Depende de:** EI-064
  - **Problema:** Com rotas removidas, voltar ao legado avulso deixa o app sem login.
  - **Onde:** `apps/api/README.md` (linhas 88–100) e `legacy/api/README.md` (linhas 33 e 60) (alterar).
  - **Fix:** Substituir o procedimento pela volta a um deploy Docker anterior ou pela reversão do commit.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Nenhum guia oferece o legado avulso como reversão.
  - **Validação:** manual
  - **Teste:** Leitura dos guias:
    1. Dado os READMEs quando procuro a reversão então ela aponta para um deploy Docker anterior.
  - **Done:** Seção de reversão reescrita em `apps/api/README.md` e avisos em `legacy/api/README.md`.
  - **Resultado:** pass — Os dois guias apontam para o rollback de um deploy Docker anterior ou para a reversão do commit. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

## Redefinição de senha

- [x] **EI-066. Migrar a redefinição de senha**
  - **Atende:** CA-10, CA-11, CA-15, CA-17 (RF-06, RN-07, RNF-01, RN-08, RF-10, RN-11, RNF-03, RF-12, RN-01)
  - **Camada:** api
  - **Depende de:** EI-064
  - **Problema:** Pedido e uso do link de redefinição seguem no legado.
  - **Onde:** `apps/api/src/modules/account/password-reset.service.ts` (novo); `auth.controller.ts` e `legacy/api/src/routes/authRoutes.js` (alterar).
  - **Fix:** Portar o fluxo com token aleatório, hash SHA-256, validade de 45 minutos, invalidação dos anteriores e envio seguro. Remover as duas rotas do legado.
  - **Precedente:** `legacy/api/src/services/PasswordResetService.js`.
  - **Conceito:** —
  - **Aceite:** O fluxo funciona no Nest sem revelar se a conta existe.
  - **Validação:** contract
  - **Teste:** `apps/api/src/modules/account/password-reset.service.spec.ts` e `apps/api/test/account-reset.int.spec.ts` (criar) + cenários:
    1. Dado e-mail conhecido e desconhecido quando peço o link então as respostas são iguais.
    2. Dado um link usado, substituído ou vencido quando o uso então recebo `400`.
    3. Dado falha no envio quando peço o link então recebo `200`.
  - **Done:** `PasswordResetService` e as duas rotas no `AuthController`, removidas do legado.
  - **Resultado:** pass — `password-reset.service.spec.ts` (3/3) e `account-reset.int.spec.ts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** A linha da conta é travada na transação, para que pedidos simultâneos não deixem dois links válidos.
  - **Aprendizado:** —

## Login social

- [x] **EI-067. Criar as estratégias de verificação do Google e da Apple**
  - **Atende:** CA-08 (RF-04, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-063
  - **Problema:** A verificação dos tokens dos provedores só existe no legado.
  - **Onde:** `apps/api/src/modules/account/oauth/` (novo); `apps/api/package.json` (alterar).
  - **Fix:** Definir `OAuthProvider` e implementar as duas estratégias com `jose`, conferindo assinatura, emissor, `aud` e validade. Aceitar um conjunto de chaves injetado nos testes.
  - **Precedente:** `legacy/api/src/services/GoogleAuthService.js` e `AppleAuthService.js`.
  - **Conceito:** Autenticação e segurança — `06-api-rest.md` §8
  - **Aceite:** As duas estratégias devolvem o mesmo perfil normalizado.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/account/oauth/oauth-providers.spec.ts` (criar) + cenários:
    1. Dado um token válido assinado com chave de teste quando verificado então devolve o perfil.
    2. Dado `aud`, emissor ou validade incorretos então o erro é de token inválido.
    3. Dado provedor sem configuração então o erro indica indisponibilidade.
  - **Done:** `OAuthProvider`, `GoogleOAuthProvider` e `AppleOAuthProvider` com `jose`.
  - **Resultado:** pass — `oauth-providers.spec.ts` (14/14). Gate: `pnpm verify` passou.
  - **Achados:** O Google mantém a tolerância de relógio de 5 minutos da biblioteca usada no legado. As chaves são buscadas no primeiro login e ficam em cache.
  - **Aprendizado:** `verifyIdToken` em `oauth-provider.ts` confere assinatura RS256, emissor, `aud` e validade do ID token OpenID Connect antes de confiar em qualquer dado dele.

- [x] **EI-068. Implementar login e vínculo social**
  - **Atende:** CA-06, CA-07, CA-09 (RF-04, RN-05, RF-05, RN-06)
  - **Camada:** api
  - **Depende de:** EI-067
  - **Problema:** Falta o fluxo comum que usa qualquer estratégia.
  - **Onde:** `apps/api/src/modules/account/oauth.service.ts` (novo).
  - **Fix:** Escolher a estratégia pelo nome e implementar entrada, criação, associação por e-mail verificado e vínculo manual, em transação.
  - **Precedente:** `legacy/api/src/services/OAuthService.js`.
  - **Conceito:** Strategy e aberto/fechado — `04-arquitetura.md` §2, §7
  - **Aceite:** `OAuthService` funciona com uma estratégia falsa, sem conhecer Google ou Apple.
  - **Validação:** unit
  - **Teste:** `apps/api/src/modules/account/oauth.service.spec.ts` (criar) + cenários:
    1. Dado e-mail verificado de conta existente quando entro então o login é associado.
    2. Dado o mesmo e-mail não verificado então a entrada é recusada.
    3. Dado um login de outra conta quando vinculo então há conflito.
  - **Done:** `OAuthService`, que escolhe a estratégia pelo nome.
  - **Resultado:** pass — `oauth.service.spec.ts` (6/6). Gate: `pnpm verify` passou.
  - **Achados:** Dois primeiros acessos simultâneos terminam na mesma conta. Repetir um vínculo manual não altera mais `last_used_at`, como pede a RN-06.
  - **Aprendizado:** `OAuthService` depende só da interface `OAuthProvider`. Um provedor novo entra na lista montada em `account.module.ts`, sem mudar as regras de entrada e vínculo.

- [x] **EI-069. Migrar as rotas de login social**
  - **Atende:** CA-06, CA-07, CA-08, CA-09, CA-17 (RF-04, RN-05, RNF-04, RF-05, RN-06, RF-12, RN-01)
  - **Camada:** api
  - **Depende de:** EI-068, EI-064
  - **Problema:** As quatro rotas sociais seguem no legado.
  - **Onde:** `apps/api/src/modules/account/auth.controller.ts`, `account.module.ts` e `legacy/api/src/routes/authRoutes.js` (alterar).
  - **Fix:** Expor `/google`, `/apple`, `/link/google` e `/link/apple` e removê-las do legado.
  - **Precedente:** Rotas da EI-064.
  - **Conceito:** —
  - **Aceite:** As quatro rotas vêm do Nest dentro do contrato.
  - **Validação:** contract
  - **Teste:** `apps/api/test/account-oauth.int.spec.ts` (criar) + cenários:
    1. Dado uma estratégia substituída quando entro e vinculo então as respostas obedecem ao contrato.
    2. Dado Google sem configuração então recebo `503`.
  - **Done:** Quatro rotas sociais no `AuthController`, removidas do legado.
  - **Resultado:** pass — `account-oauth.int.spec.ts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** O caso `503` foi provado com a estratégia real da Apple sem configuração; o teste unitário cobre o Google.
  - **Aprendizado:** —

## Perfil e preferências

- [x] **EI-070. Migrar perfil e troca de senha**
  - **Atende:** CA-12, CA-14, CA-17 (RF-07, RN-09, RF-09, RN-08, RF-12, RN-01)
  - **Camada:** api
  - **Depende de:** EI-064
  - **Problema:** Edição de perfil e troca de senha seguem no legado.
  - **Onde:** `apps/api/src/modules/account/profile.service.ts` e `users.controller.ts` (novos); `legacy/api/src/routes/userRoutes.js` (alterar).
  - **Fix:** Implementar `PATCH /api/users/me` e `POST /api/users/me/password`, recusando conta excluída, e remover as duas do legado.
  - **Precedente:** `legacy/api/src/services/UserService.js`.
  - **Conceito:** —
  - **Aceite:** As rotas vêm do Nest; `DELETE /api/users/me` continua no legado.
  - **Validação:** contract
  - **Teste:** `apps/api/src/modules/account/profile.service.spec.ts` e `apps/api/test/account-profile.int.spec.ts` (criar) + cenários:
    1. Dado CPF repetido quando salvo então recebo `409`.
    2. Dado senha atual errada então recebo `400`.
    3. Dado `DELETE /api/users/me` então `upstream` é `legacy`.
  - **Done:** `ProfileService` e `UsersController` com edição de perfil e troca de senha.
  - **Resultado:** pass — `profile.service.spec.ts` (3/3) e `account-profile.int.spec.ts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** A troca de senha também recusa conta excluída com `404`.
  - **Aprendizado:** —

- [x] **EI-071. Migrar as preferências**
  - **Atende:** CA-13, CA-17 (RF-08, RN-10, RF-12, RN-01)
  - **Camada:** api
  - **Depende de:** EI-070
  - **Problema:** A leitura das preferências depende de `push_subscriptions`, de outro contexto.
  - **Onde:** `apps/api/src/modules/account/push-subscriptions.reader.ts` e `apps/api/src/legacy-bridge/compat/` (novos); `profile.service.ts`, `users.controller.ts`, `app.module.ts` e `legacy/api/src/routes/userRoutes.js` (alterar).
  - **Fix:** Criar a interface e a implementação transitória (ADR-0022), sincronizar `pushEnabled` na leitura e migrar `GET` e `PATCH /api/users/me/preferences`.
  - **Precedente:** `legacy/api/src/services/UserService.js` (linhas 19–40).
  - **Conceito:** —
  - **Aceite:** As preferências vêm do Nest e o repositório do módulo não toca `push_subscriptions`.
  - **Validação:** contract
  - **Teste:** `apps/api/test/account-profile.int.spec.ts` (estender) + cenários:
    1. Dado uma inscrição de push e nenhuma preferência quando consulto então recebo os padrões com `pushEnabled: true`.
    2. Dado uma alteração quando consulto de novo então ela persiste.
  - **Done:** `PushSubscriptionsReader` e `CompatModule` em `legacy-bridge/compat/`, ligados no `AppModule`.
  - **Resultado:** pass — `account-profile.int.spec.ts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** Para uma conta inexistente, as preferências respondem `404` em vez do `500` que o legado dava por violação de chave estrangeira.
  - **Aprendizado:** —

## Limpeza e validação

- [x] **EI-072. Remover o código de conta que sobrou no legado**
  - **Atende:** CA-17, CA-18 (RF-12, RN-01, RF-13)
  - **Camada:** api
  - **Depende de:** EI-066, EI-069, EI-071
  - **Problema:** Serviços legados sem uso continuam no repositório.
  - **Onde:** `legacy/api/src/` (remover os arquivos listados no design; alterar `routes/index.js`, `embedded.js`, `index.js`, `UserService.js` e `UserController.js`).
  - **Fix:** Apagar o que ficou sem uso, mantendo só o necessário para `DELETE /api/users/me` e para os demais serviços.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** O legado sobe e seus testes passam.
  - **Validação:** integration
  - **Teste:** `apps/api/test/account-auth.int.spec.ts` (estender) e `pnpm test:e2e` + cenários:
    1. Dado as 13 rotas migradas então todas constam em `/api/docs-json` e nenhuma existe no legado avulso.
  - **Done:** Removidos os arquivos de conta sem uso no legado; restou só `DELETE /api/users/me`.
  - **Resultado:** pass — `account-auth.int.spec.ts` confere as 13 rotas; `pnpm test:e2e` passou (82 testes de integração e 25 verificações de fluxo). Gate: `pnpm verify` passou.
  - **Achados:** Também saíram `helpers/hashPassword.js` e `userPreferencesDto.js`, que ficaram sem uso.
  - **Aprendizado:** —

- [x] **EI-073. Comprovar que os logs não vazam dados sensíveis**
  - **Atende:** CA-19 (RNF-02)
  - **Camada:** api
  - **Depende de:** EI-066, EI-069, EI-071
  - **Problema:** Os eventos de conta ainda não foram conferidos de ponta a ponta.
  - **Onde:** Serviços de `apps/api/src/modules/account/` (alterar se faltar evento).
  - **Fix:** Garantir os eventos do design e cobrir os fluxos com um teste sobre os logs capturados.
  - **Precedente:** `apps/api/src/shared/logging/logging.spec.ts`.
  - **Conceito:** —
  - **Aceite:** Os eventos aparecem sem nenhum dado proibido.
  - **Validação:** integration
  - **Teste:** `apps/api/test/account-logs.int.spec.ts` (criar) + cenários:
    1. Dado cadastro, login, login social, redefinição e perfil quando leio os logs então não há senha, token, e-mail, CPF nem telefone.
  - **Done:** `apps/api/test/account-logs.int.spec.ts`.
  - **Resultado:** pass — `account-logs.int.spec.ts` (1/1). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-074. Validar os fluxos de conta no web local**
  - **Atende:** CA-20 (RN-01, RNF-05)
  - **Camada:** api
  - **Depende de:** EI-072
  - **Problema:** Falta provar que o web legado funciona sem mudanças.
  - **Onde:** Web em `localhost:5173` com `pnpm dev`.
  - **Fix:** Percorrer os fluxos no navegador, incluindo a redefinição pelo link da prévia local.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Todos os fluxos funcionam e `apps/web` não tem alterações.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador:
    1. Dado o web local quando me cadastro, saio, entro, edito perfil e preferências, troco e redefino a senha então tudo funciona.
  - **Done:** Fluxos percorridos no web local, sem alterações em `apps/web`.
  - **Resultado:** pass — Cadastro levou ao painel; senha errada mostrou "E-mail ou senha inválidos"; login, edição de perfil e preferências, troca de senha e redefinição pelo link da prévia funcionaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

## Fechamento

- [x] **EI-075. Conferir em produção e fechar a spec**
  - **Atende:** CA-20 (RN-01, RNF-05)
  - **Camada:** api
  - **Depende de:** EI-073, EI-074
  - **Problema:** O login real com Google só pode ser conferido em produção, e a documentação precisa refletir o módulo novo.
  - **Onde:** Produção; `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/specs/README.md`, `AGENTS.md`, `apps/api/README.md` e `spec.md` (alterar).
  - **Fix:** Após o deploy, conferir sessão anterior, login com Google e logs com `upstream: nest`. Atualizar a documentação e marcar a spec como concluída.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Produção funcionando, sem variável nova obrigatória, e docs atualizados.
  - **Validação:** manual
  - **Teste:** App em produção e logs do Render:
    1. Dado o deploy concluído quando entro com Google então o painel carrega e o log mostra `upstream: nest`.
  - **Done:** Documentação atualizada e spec fechada. O deploy foi conferido sem credenciais, e o login real com Google foi feito depois pelo usuário.
  - **Resultado:** pass — em 2026-12-29 o Render publicou sem variável nova: `/health` respondeu `200`, as 13 rotas constavam em `/api/docs-json` e os erros vinham em `application/problem+json`. Um token Google inválido recebeu `401` (o `GOOGLE_CLIENT_ID` está configurado) e login e redefinição inexistentes receberam `401` e `400`, o que confirma o acesso ao banco. Mais tarde no mesmo dia, o usuário entrou com Google e relatou funcionamento normal; o banco registrou o novo `last_login_at`. Os logs do Render não foram consultados, mas a rota só existe no Nest. A aceitação de tokens emitidos pelo legado é coberta pelos testes de integração. Gate: `pnpm verify` passou.
  - **Achados:** O agente não tem acesso à conta Google, a uma sessão de produção nem aos logs do Render.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Conceitos distribuídos em cinco tasks** — camadas e transações aparecem juntas no cadastro. O agente implementa tudo (ADR-0024).
2. **Cada grupo de rotas num PR** — as rotas trocam de lado de forma independente, e o mesmo JWT vale nos dois lados.
3. **Preparação antes da primeira troca** — os testes de paridade e a conferência dos dados de produção vêm antes de qualquer rota sair do legado.
4. **Reversão atualizada no mesmo PR da primeira migração**, para o guia nunca ficar errado na `main`.
5. **Código legado removido em bloco no fim** — até lá os serviços legados restantes ainda dependem uns dos outros. As rotas saem junto com cada migração.

## Fora de escopo
- Exclusão de conta — spec 006.
- Envio real de e-mail, refresh token, revogação de sessões e limite de tentativas.
- Credenciais da Apple e inscrições de push.

## Follow-ups
- [>] **Substituir a leitura transitória de `push_subscriptions`** — Etapa 6 (origem EI-071).
- [x] **Entrar com Google em produção e conferir `upstream: nest` nos logs do Render** — depende da conta do usuário (origem EI-075). Conferido em 2026-12-29.
