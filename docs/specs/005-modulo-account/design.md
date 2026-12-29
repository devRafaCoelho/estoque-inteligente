# 005 — Design: Módulo de conta

## Estilo arquitetural
**Escolha:** camadas (controller → service → repository), com Strategy para os provedores de login social.
**Por quê:** a maior parte é CRUD e fluxos curtos de autenticação, como prevê o [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md).
**Por que não algo mais simples (controller direto no Prisma):** login social e redefinição têm regras que merecem teste sem HTTP, e outros módulos precisam de um serviço público. **Por que não hexagonal:** há um único banco e poucas integrações. Interfaces só nos pontos que variam (provedor social e e-mail) dão o isolamento necessário sem portas para cada repositório.

## Estrutura

```
apps/api/src/
├── modules/account/
│   ├── account.module.ts
│   ├── auth.controller.ts          # /api/auth
│   ├── users.controller.ts         # /api/users
│   ├── auth.service.ts             # cadastro, login, sessão
│   ├── oauth.service.ts            # login e vínculo social
│   ├── password-reset.service.ts
│   ├── profile.service.ts          # perfil, preferências, senha
│   ├── account-directory.service.ts  # único serviço exportado
│   ├── user.repository.ts
│   ├── auth-identity.repository.ts
│   ├── password-reset.repository.ts
│   ├── preferences.repository.ts
│   ├── password-hasher.ts
│   ├── account.errors.ts
│   ├── account.mapper.ts
│   ├── push-subscriptions.reader.ts  # interface (ADR-0022)
│   └── oauth/
│       ├── oauth-provider.ts       # interface OAuthProvider
│       ├── google-oauth.provider.ts
│       └── apple-oauth.provider.ts
├── shared/
│   ├── auth/                       # ganha TokenIssuer
│   ├── database/                   # ganha TransactionRunner
│   └── email/                      # EmailSender e implementação de prévia
└── legacy-bridge/compat/           # leitura transitória de push_subscriptions
```

## Modelo de domínio
- **Entidades:** `User`, `AuthIdentity`, `PasswordResetToken`, `UserPreferences` (modelos do Prisma, convertidos para o contrato em `account.mapper.ts`).
- **Value objects:** nenhum. Normalização de e-mail, nome e dígitos fica em funções puras.
- **Invariantes:** e-mail único; um login social por conta; token de redefinição de uso único.
- **Eventos de domínio:** nenhum.

## Interfaces

| Interface | Onde | Implementações |
|-----------|------|----------------|
| `OAuthProvider` | `account` | `GoogleOAuthProvider`, `AppleOAuthProvider` |
| `EmailSender` | `shared/email` | `PreviewEmailSender`; `InMemoryEmailSender` nos testes |
| `PushSubscriptionsReader` | `account` | Transição em `legacy-bridge/compat`; `notifications` na Etapa 6 |

`OAuthProvider.verify(idToken, hints)` devolve um perfil normalizado (`provider`, `providerUserId`, `email`, `emailVerified`, `name`, `avatarUrl`). `OAuthService` escolhe a estratégia pelo nome e não conhece detalhes de cada provedor.

`AccountDirectoryService` oferece `findById`, `findByEmail` e `findManyByIds`, devolvendo só `id`, `email`, `firstName`, `lastName` e `avatarUrl` de contas não excluídas.

### E-mail
`EmailSender.send({ template, to, subject, text })` devolve `{ delivered: boolean }`. Cada módulo monta a própria mensagem em texto simples; o layout HTML volta junto com o envio real.

- `development`: grava a prévia em `EMAIL_PREVIEW_DIR`, para permitir testar a redefinição.
- `production`: registra apenas `{ event: 'email.preview', template }`.
- Os chamadores usam um envio seguro que captura falhas e registra um aviso.

## Contratos da API

| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| POST | `/api/auth/register` | `RegisterRequest` | `201 SessionResponse` | 409, 422 | não |
| POST | `/api/auth/login` | `LoginRequest` | `SessionResponse` | 401, 422 | não |
| GET | `/api/auth/me` | — | `UserResponse` | 401, 404 | sim |
| POST | `/api/auth/google` | `OAuthRequest` | `SessionResponse` | 401, 403, 422, 503 | não |
| POST | `/api/auth/apple` | `OAuthRequest` | `SessionResponse` | 401, 403, 422, 503 | não |
| POST | `/api/auth/link/google` | `OAuthRequest` | `OAuthLinkResponse` | 401, 404, 409, 422, 503 | sim |
| POST | `/api/auth/link/apple` | `OAuthRequest` | `OAuthLinkResponse` | 401, 404, 409, 422, 503 | sim |
| POST | `/api/auth/forgot-password` | `ForgotPasswordRequest` | `ForgotPasswordResponse` | 422 | não |
| POST | `/api/auth/reset-password` | `ResetPasswordRequest` | `ResetPasswordResponse` | 400, 404, 422 | não |
| PATCH | `/api/users/me` | `UserUpdateRequest` | `UserResponse` | 401, 404, 409, 422 | sim |
| GET | `/api/users/me/preferences` | — | `PreferencesResponse` | 401, 404 | sim |
| PATCH | `/api/users/me/preferences` | `PreferencesUpdateRequest` | `PreferencesResponse` | 401, 404, 422 | sim |
| POST | `/api/users/me/password` | `PasswordChangeRequest` | `PasswordChangeResponse` | 400, 401, 404, 422 | não |

Schemas em `packages/contracts/src/account.ts`. Os limites de cada campo seguem `legacy/api/src/schemas/authSchemas.js` e `userSchemas.js`; as respostas seguem `UserDto` e `UserPreferencesDto`.

- Os `POST` que respondiam `200` usam `@HttpCode(200)`, porque o padrão do Nest é `201`.
- Rotas públicas usam `@Public()`.
- Normalizações ficam no serviço, para os schemas continuarem representáveis no OpenAPI ([ADR-0019](../../adr/0019-validacao-zod-nativa-do-nest.md)).
- Schemas de resposta são tolerantes com dados antigos (por exemplo, `email` como texto), já que uma resposta fora do contrato vira `500`.
- Erros de negócio são classes do módulo mapeadas no `DomainErrorRegistry`, com as mensagens do legado. A tela de login procura a palavra "credenciais" na mensagem.

## Banco
- **Migrations e índices:** nenhum. As consultas usam os índices existentes de `users.email`, `user_auth_identities (provider, provider_user_id)` e `password_reset_tokens.token_hash`.
- **Transações:** cadastro (conta, preferências, identidade); primeiro login social; pedido de redefinição; redefinição; troca de senha. O hash bcrypt é calculado fora da transação.
- **Concorrência:** dois cadastros simultâneos com o mesmo e-mail esbarram na restrição única e viram `409`. O token de redefinição é consumido com atualização condicionada (`used_at IS NULL`), de modo que só um de dois usos simultâneos passa.
- **`TransactionRunner`:** abre a transação e a guarda em `AsyncLocalStorage`; os repositórios usam a transação corrente quando existe. Prepara as operações entre módulos do [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md).
- **Horários:** colunas `TIME` chegam do Prisma como `Date` em UTC e são convertidas de e para `HH:mm`.

## Configuração
`shared/config` passa a ler `JWT_EXPIRATION`, `APP_URL`, `GOOGLE_CLIENT_ID`, `APPLE_CLIENT_ID` e `EMAIL_PREVIEW_DIR`, com os mesmos padrões do legado. `APPLE_TEAM_ID` e `APPLE_KEY_ID` não eram usados e ficam de fora.

## Saída do legado
- Cada rota sai de `legacy/api/src/routes` na mesma task que a migra. Ao final, saem `authRoutes`, `AuthController`, `authSchemas`, `userSchemas`, `AuthService`, `OAuthService`, `PasswordResetService`, `AppleAuthService`, `GoogleAuthService` e `PasswordResetTokenRepository`, além do aquecimento do Google em `embedded.js` e `index.js`.
- `UserService.deleteAccount`, `UserController` e `userRoutes` ficam até a spec 006. `UserRepository` e `UserPreferencesRepository` continuam, porque outros serviços legados os usam.
- `apps/api/test/single-process.int.spec.ts` passa a usar rotas que ficam no legado até a Etapa 6, como `/api/notifications`.
- `apps/api/README.md` troca a reversão para o legado avulso pela volta a um deploy Docker anterior.

## Observabilidade
- **Logs:** `account.registered`, `account.login_failed` (motivo, sem e-mail), `account.oauth_linked`, `account.password_reset`, `email.preview`, `email.failed`. `idToken`, `newPassword`, `currentPassword` e `passwordHash` entram na lista de campos removidos.
- **Métricas:** Etapa 8. Os eventos acima já permitem contar cadastros e falhas de login.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Regras dos serviços com repositórios falsos e provedores simulados; normalizações; verificação de token com chaves geradas no teste |
| integration | Repositórios, transações, conversão de horários e uso simultâneo do token de redefinição |
| contract | Cada rota contra o processo único, validando a resposta com o schema e conferindo `upstream` |
| e2e | `apiFlow.test.mjs` sem mudanças |
| browser | Cadastro, login, perfil, preferências e troca de senha no web local; login com Google em produção após o deploy |

## Conceitos aplicados
- Camadas — `04-arquitetura.md` §3 — organização do módulo.
- Quando não usar hexagonal — `04-arquitetura.md` §4 — justificativa do estilo.
- Strategy e aberto/fechado — `04-arquitetura.md` §2, §7 — `OAuthProvider`.
- Status HTTP — `06-api-rest.md` §4 — preservação de `400`, `401`, `403`, `409`, `422` e `503`.
- Autenticação e segurança — `06-api-rest.md` §8 — JWT, OpenID Connect, bcrypt e logs sem dados pessoais.
- Transações — `07-banco-de-dados.md` §5 — cadastro e redefinição de senha.

## Decisões
1. **Exigir e-mail verificado para vincular automaticamente.** O legado vinculava sem conferir, o que permitiria tomar uma conta com um e-mail não comprovado. A recusa usa `403`, status que a rota já tinha.
2. **Migrar a Apple junto com o Google.** Dá duas implementações reais à Strategy e tira todo `/api/auth` do legado.
3. **Verificar os tokens dos dois provedores com `jose`**, usando as chaves públicas (JWKS) de cada um. Uma só biblioteca, com cache das chaves.
4. **Manter bcrypt com custo 10** (`bcryptjs`), compatível com os hashes existentes.
5. **Adiar a exclusão de conta para a spec 006**, conforme o item 1 do ADR-0022.
6. **`EmailSender` em `shared/`**, porque `household` também envia e-mail. Na Etapa 6, `notifications` pode assumir a implementação.
7. **Falha de e-mail na redefinição não vira `500`.** No legado virava, o que revelava que a conta existia.
8. **`PATCH /api/users/me` recusa conta excluída com `404`.** O legado ainda a alterava.
9. **Mensagens de validação por campo vêm do Zod em português.** O status, o texto "Dados inválidos" e o formato de `details` não mudam.
10. **Sem limite de tentativas agora.** Exigiria tratar o IP real atrás do proxy do Render e introduzir `429` no login; o uso é pessoal.

## Riscos
- O Zod recusar um e-mail que o Joi aceitava — comparar os casos comuns e usar validação permissiva no login.
- Um dado antigo fora do contrato derrubar `GET /api/auth/me` — respostas tolerantes e conferência com os dados de produção, só leitura, antes do deploy.
- Falha ao buscar as chaves do provedor — o legado respondia `401`; mantido para não disparar as novas tentativas que o web faz em `503`.
- Perder a reversão para o legado avulso — como não há migration, voltar a um deploy anterior é seguro.
