# Próximos passos — Técnico

Entregas técnicas para colocar o Estoque Inteligente em **produção séria**.  
Estrutura no formato de **cards de entrega** (como um board): cada card tem objetivo, escopo back/front/ops, env, testes e critério de pronto.

**Estado atual (resumo):** web PWA + API no Render + Postgres já utilizáveis. Código de Apple/Google/e-mail/push **já existe** em grande parte; o que falta é credencial, provedor sério, infra e polish de go-live.

**Ordem sugerida dos cards:** 1 → … → último (React Native).

Documento de produto/negócio: [`PROXIMOS-PASSOS-PRODUTO.md`](./PROXIMOS-PASSOS-PRODUTO.md).

---

## Índice de cards

| ID | Card | Prioridade |
|----|------|------------|
| T-01 | Hardening Render / Vercel (always-on, env, cold start) | Alta |
| T-02 | E-mail transacional (Resend/SendGrid/SES + DNS) | Alta |
| T-03 | Storage de cupons (S3 / R2) | Alta |
| T-04 | Observabilidade (Sentry) + cron (digest/monitor) | Alta |
| T-05 | Páginas legais + aceite no cadastro | Alta |
| T-06 | Domínio próprio + DNS (`app.` / `api.` / LP) | Alta |
| T-07 | Landing page (repo separado) | Média |
| T-08 | Ambiente staging | Média |
| T-09 | Login Apple em produção (credenciais) | Média |
| T-10 | CI básico (GitHub Actions) | Baixa |
| T-11 | Filas Redis + rate limit distribuído | Baixa |
| T-12 | Offline parcial (PWA) | Baixa |
| T-13 | Mais UFs no NF-e | Baixa |
| T-14 | Gateway de pagamento (assinaturas) | Baixa |
| T-15 | App React Native + lojas | Por último |

---

## T-01 — Hardening Render / Vercel

**Objetivo:** API sempre responsiva; front e API com env corretas em produção.

### Ops / Render (API)

- [ ] Subir plano **pago / always-on** (sem spin-down do free).
- [ ] Confirmar variáveis (painel Render):

| Variável | Valor esperado |
|----------|----------------|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Postgres gerenciado |
| `JWT_SECRET` | secreto forte (único de prod) |
| `CORS_ORIGIN` | `https://estoque-inteligente-client.vercel.app` (+ localhost se ainda testar local) |
| `APP_URL` | URL pública do front (ex. `https://estoque-inteligente-client.vercel.app`) |
| `GOOGLE_CLIENT_ID` | mesmo do front |
| `SMTP_*` / `EMAIL_FROM` | ver T-02 |
| `NF_MOCK_COLLECTOR` | `false` |
| `AI_*` | cotas sensatas |

- [ ] Smoke: `GET /health` responde em &lt; 2s após idle.

### Ops / Vercel (client)

- [ ] `VITE_API_BASE_URL` = URL da API Render (sem barra final, **nunca** `api.example.com`).
- [ ] `VITE_GOOGLE_CLIENT_ID` = Client ID real.
- [ ] Redeploy **sem** build cache após mudar `VITE_*`.

### Testes

- [ ] Login e-mail/senha e Google na URL de produção.
- [ ] Convite familiar: link do e-mail abre o `APP_URL` certo (não localhost).

**Done when:** cold start não atrapalha login; env de prod documentadas e corretas.

---

## T-02 — E-mail transacional (provedor + DNS)

**Objetivo:** e-mails (boas-vindas, reset, convite, digest) chegarem em Gmail **e** Hotmail/Outlook.

**Hoje:** Nodemailer + Gmail SMTP; Hotmail costuma filtrar. Código: `EmailService`, `emailLayout`, `HouseholdService.invite`, `PasswordResetService`, `NotificationDigestService`.

### Ops — escolher provedor (ex.: Resend)

1. Conta: [https://resend.com](https://resend.com) (alternativas: [SendGrid](https://sendgrid.com), [Amazon SES](https://aws.amazon.com/ses/)).
2. Adicionar domínio e seguir DNS (SPF, DKIM, DMARC).
3. Criar API key / SMTP.

### Back (`estoque-inteligente-service-api`)

Opção A (mínima) — manter Nodemailer, só trocar env:

```env
SMTP_HOST=smtp.resend.com   # ou host do provedor
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=resend            # conforme docs do provedor
SMTP_PASS=<API_KEY>
EMAIL_FROM=noreply@seudominio.com
```

Opção B (recomendada depois) — adapter `EmailService` com SDK Resend (`RESEND_API_KEY`), fallback SMTP.

- [ ] Garantir `send` vs `sendSafe`: reset de senha deve **falhar visível** se e-mail não sair; convite pode continuar best-effort **mas** logar e, se possível, retornar `emailDelivered: false` no JSON.
- [ ] Templates: revisar links (`APP_URL`) em convite, reset, boas-vindas.
- [ ] Script digest: `npm run notifications:digest` + cron (T-04).

### Front

- [ ] Se API devolver `emailDelivered: false` no convite, toast: “Convite criado, mas o e-mail pode não ter sido enviado”.
- [ ] (Opcional) botão “Copiar link do convite” na UI de convites pendentes (útil em teste sem e-mail).

### Testes

- [ ] Cadastro → e-mail boas-vindas (Gmail + Hotmail).
- [ ] Esqueci senha → link funciona.
- [ ] Convite familiar → Hotmail na caixa de entrada (não só spam).
- [ ] Log Render sem `Falha ao enviar e-mail` nos fluxos felizes.

**Done when:** Hotmail recebe convite/reset de forma confiável com domínio + SPF/DKIM.

---

## T-03 — Storage de cupons (S3 / Cloudflare R2)

**Objetivo:** fotos de cupom não morrerem no redeploy do Render (`uploads/` local é efêmero).

**Hoje:** `UPLOAD_DIR` + multer → `uploads/receipts/{userId}/…` + `media_url` relativo (`src/middlewares/uploadReceipt.js`, `src/config/storage.js`).

### Ops

1. Criar bucket privado (ex. [Cloudflare R2](https://developers.cloudflare.com/r2/) ou [S3](https://aws.amazon.com/s3/)).
2. Credenciais IAM / R2 API token com put/get/delete só nesse bucket.

### Back

Novas env (exemplo R2/S3):

```env
STORAGE_DRIVER=s3
S3_ENDPOINT=https://<accountid>.r2.cloudflarestorage.com
S3_REGION=auto
S3_BUCKET=estoque-inteligente-receipts
S3_ACCESS_KEY_ID=
S3_SECRET_ACCESS_KEY=
S3_PUBLIC_BASE_URL=   # se usar URL assinada, pode ficar vazio
```

- [ ] Abstrair `storage.js`: `saveReceipt(userId, file)` → retorna key/URL.
- [ ] `parse-image`: gravar no bucket; `media_url` = key ou URL assinada.
- [ ] Ao excluir conta / intake: apagar objeto (LGPD).
- [ ] Lifecycle: expirar objetos órfãos &gt; N dias (opcional).

### Front

- Sem mudança obrigatória no fluxo (continua `FormData` para `parse-image`).
- [ ] Se preview precisar da imagem depois, consumir URL assinada da API.

### Testes

- [ ] Upload foto → draft → confirm; redeploy API → `media_url` ainda acessível (se necessário).
- [ ] Disco local `uploads/` vazio em prod (ou só fallback dev).

**Done when:** cupons em object storage; Render redeploy não apaga mídia.

---

## T-04 — Observabilidade + cron

**Objetivo:** saber quando quebra; digest/monitor rodarem sozinhos.

### Back — Sentry (ou similar)

1. Projeto: [https://sentry.io](https://sentry.io)
2. Env: `SENTRY_DSN=`
3. Integrar no Express (`errorHandler` + request) e no boot.

### Front — Sentry

1. `@sentry/react` + DSN `VITE_SENTRY_DSN`
2. Capturar erros de boundary + falhas de API relevantes.

### Cron

| Job | Como | Frequência sugerida |
|-----|------|---------------------|
| Digest e-mail | `npm run notifications:digest` | 1×/dia (manhã) |
| Monitor estoque | endpoint interno autenticado por secret **ou** script | a cada 6–12h |

- [ ] Render Cron Jobs / GitHub Actions schedule / EasyCron chamando script com `DATABASE_URL`.
- [ ] Secret `CRON_SECRET` se expor HTTP.

### Testes

- [ ] Forçar erro 500 → aparece no Sentry.
- [ ] Cron digest roda e atualiza `last_email_digest_at`.

**Done when:** erros visíveis no Sentry; digest não depende de alguém abrir o app.

---

## T-05 — Páginas legais + aceite no cadastro

**Objetivo:** Privacidade + Termos públicos e aceite versionado (base LGPD / lojas).

### Conteúdo

- [ ] Redigir Política de Privacidade e Termos de Uso (jurídico / template).
- [ ] Hospedar na LP (T-07) **ou** rotas públicas no client: `/privacidade`, `/termos`.

### Back

- [ ] Colunas (ex.): `users.terms_accepted_at`, `users.terms_version`, `users.privacy_version`.
- [ ] Cadastro/login social: exigir `acceptedTerms: true` + versão atual (`TERMS_VERSION` env).
- [ ] Endpoint `GET /api/legal/current` → `{ termsVersion, privacyVersion, urls }`.

### Front

- [ ] Checkbox obrigatório no cadastro (e 1ª vez social se faltar).
- [ ] Links abrem Privacidade/Termos.
- [ ] Bloquear submit sem aceite.

### Testes

- [ ] Cadastro sem aceite → 422.
- [ ] Versão gravada no usuário após aceite.

**Done when:** aceite versionado no banco + páginas públicas no ar.

---

## T-06 — Domínio próprio + DNS

**Objetivo:** URLs profissionais e estáveis para OAuth, e-mail e PWA.

Exemplo:

| Host | Aponta para |
|------|-------------|
| `estoqueinteligente.com.br` | Landing (T-07) |
| `app.estoqueinteligente.com.br` | Vercel (client) |
| `api.estoqueinteligente.com.br` | Render (API) |

### Checklist

- [ ] Comprar domínio + DNS (Cloudflare recomendado).
- [ ] SSL automático.
- [ ] Atualizar `APP_URL`, `CORS_ORIGIN`, `VITE_API_BASE_URL`.
- [ ] Google Cloud → Origens JS: `https://app.…`
- [ ] Apple (T-09): Return URLs / domains no Service ID.
- [ ] E-mail (T-02): SPF/DKIM no mesmo domínio.

### Testes

- [ ] App e API só pelo domínio novo; OAuth Google ok.

**Done when:** produção usa domínio próprio ponta a ponta.

---

## T-07 — Landing page (repo separado)

**Objetivo:** página de aquisição fora do app logado.

**Decisão:** **repositório novo** (ex. `estoque-inteligente-landing`), deploy estático (Vercel/Netlify). **Não** misturar com o shell autenticado do client.

### Escopo do repo LP

- [ ] Hero: marca, 1 frase, CTA “Entrar” / “Criar conta” → `APP_URL/login` e `/cadastro`.
- [ ] 3–5 benefícios, print do app, FAQ curto.
- [ ] Links Privacidade / Termos (T-05).
- [ ] (Opcional) preços quando houver plano (T-14).

### Ops

- [ ] Domínio apex → LP (T-06).
- [ ] Analytics leve (Plausible/GA) se desejar.

### Testes

- [ ] CTA abre o app correto.
- [ ] Mobile ok; Lighthouse básico.

**Done when:** LP no ar com CTA funcional para o app.

---

## T-08 — Ambiente staging

**Objetivo:** testar antes de afetar usuários reais.

| Peça | Staging |
|------|---------|
| API | segundo serviço Render (`…-staging`) |
| DB | Postgres separado |
| Front | Preview Vercel ou `staging.app.…` |
| Env | `APP_URL` / `CORS` / OAuth origins de staging |

### Back / Front

- [ ] Mesmo código; só env diferente.
- [ ] Documentar no README: como apontar local → staging.

### Testes

- [ ] Deploy staging → smoke → só então prod.

**Done when:** existe caminho staging → prod documentado.

---

## T-09 — Login Apple em produção

**Objetivo:** Sign in with Apple operacional (código base **já existe**).

**Já no código:**

- API: `POST /api/auth/apple`, `POST /api/auth/link/apple`, `AppleAuthService`, env `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` (+ chave privada).
- Client: `AppleSignInButton`, `VITE_APPLE_CLIENT_ID`, `VITE_APPLE_REDIRECT_URI`, login/cadastro/Minha conta.

### Ops — credenciais Apple

1. Conta: [Apple Developer](https://developer.apple.com) (~US$ 99/ano).
2. **Identifiers → App IDs:** criar App ID com “Sign In with Apple”.
3. **Identifiers → Services IDs:** criar Service ID (este é o `client_id` web)  
   - Domains: `app.seudominio.com` / `estoque-inteligente-client.vercel.app`  
   - Return URLs: origem do front (popup) — ex. `https://app.seudominio.com` e/ou URL exata exigida pelo JS Apple.
4. **Keys:** criar chave “Sign In with Apple” → baixar `.p8` **uma vez**.  
   - `APPLE_KEY_ID` = Key ID  
   - `APPLE_TEAM_ID` = Membership → Team ID  
   - `APPLE_CLIENT_ID` = Services ID  
5. Docs oficiais: [Sign in with Apple](https://developer.apple.com/sign-in-with-apple/) · [Configure for web](https://developer.apple.com/help/account/configure-app-capabilities/configure-sign-in-with-apple-for-the-web/).

### Back — env Render

```env
APPLE_CLIENT_ID=com.seudominio.estoque.web
APPLE_TEAM_ID=XXXXXXXXXX
APPLE_KEY_ID=XXXXXXXXXX
# Arquivo .p8: definir como a API lê (path APPLE_PRIVATE_KEY_PATH ou APPLE_PRIVATE_KEY multilinha)
```

- [ ] Confirmar `AppleAuthService` lê a `.p8` em prod (path seguro ou secret multilinha).
- [ ] Sem credencial → 503 claro (já alinhado ao padrão Google).
- [ ] Testes API: token inválido → 401; sem config → 503.

### Front — env Vercel

```env
VITE_APPLE_CLIENT_ID=com.seudominio.estoque.web
VITE_APPLE_REDIRECT_URI=https://app.seudominio.com
```

- [ ] Botões já nas telas; só passam a aparecer com Client ID.
- [ ] Validar popup em Safari e Chrome.
- [ ] Fluxo “Hide My Email” (relay): e-mail relay aceito e único.

### Testes manuais

- [ ] Login Apple cria usuário novo.
- [ ] Login Apple em conta existente (mesmo e-mail) vincula / entra.
- [ ] Vincular Apple em Minha conta.
- [ ] Usuário só Apple tenta senha → mensagem de login social.

**Done when:** botão Apple funciona em produção com Service ID + `.p8` no Render.

---

## T-10 — CI básico (GitHub Actions)

**Objetivo:** testes/build no PR (opcional; deploy já é Vercel/Render).

### Back — `.github/workflows/ci.yml`

- [ ] `npm ci`
- [ ] Rodar subset: `test:nf-url`, `test:household`, `test:shopping-share`, etc. (com Postgres service ou só unitários sem DB).
- [ ] (Opcional) `node -c` / lint se houver.

### Front — `.github/workflows/ci.yml`

- [ ] `npm ci` + `npm run build` (com `VITE_*` dummy).
- [ ] `npm run test:shopping-share`.

**Done when:** PR vermelho se build/teste falhar.

---

## T-11 — Filas Redis + rate limit distribuído

**Objetivo:** OCR/NF/digest fora do request HTTP; rate limit de IA entre instâncias.

### Back

- [ ] Redis (Render Redis / Upstash).
- [ ] BullMQ: filas `parse-image`, `nf-collect`, `email-digest`.
- [ ] `AiRateLimitService`: contadores no Redis (não só memória).
- [ ] Env: `REDIS_URL=`

### Testes

- [ ] Duas instâncias API compartilham cota de IA.
- [ ] Job digest processa fila.

**Done when:** rate limit e jobs pesados não dependem de um único processo.

---

## T-12 — Offline parcial (PWA)

**Objetivo:** ler estoque/lista em cache; enfileirar baixa simples offline.

### Front

- [ ] Cache de GET produtos/lista ativa no SW (`src/sw.js`).
- [ ] Queue IndexedDB para `stock-out` confirm quando offline → sync ao voltar.
- [ ] UI: banner “Você está offline”.

### Back

- [ ] Idempotência em confirms (header `Idempotency-Key`) para não duplicar sync.

### Testes

- [ ] Offline: abre lista/produtos cached.
- [ ] Online de novo: baixa pendente confirma 1×.

**Done when:** mercado sem sinal ainda consulta lista; sync não duplica.

---

## T-13 — Mais UFs no NF-e

**Objetivo:** ampliar `NF_PRIORITY_STATES` com novos adapters.

**Padrão atual:** `portalHelpers` + collector + registry em `NfCollectorFactory` + allowlist env + teste em `tests/nfCollectors.test.mjs`.

Por UF nova (ex. RS, SC, PE):

### Back

- [ ] URL builder do portal SEFAZ.
- [ ] Objeto `XxNfCollector` em `collectors.js`.
- [ ] Registrar no factory.
- [ ] Incluir em `NF_PRIORITY_STATES` (Render + `.env.example`).
- [ ] Cobertura: `GET /api/nf/coverage`.
- [ ] Teste unitário do builder/parse (HTML fixture se possível).

### Front

- [ ] Copy/gate de UF já usa coverage — validar mensagem para a nova UF.

**Done when:** QR da UF nova gera draft ou fallback foto documentado.

---

## T-14 — Gateway de pagamento (assinaturas)

**Objetivo:** planos Free/Plus/Família cobrados.

### Back

- [ ] Escolher [Stripe](https://stripe.com) ou [Pagar.me](https://pagar.me).
- [ ] Tabelas: `subscriptions`, `plan`, `customer_id`.
- [ ] Webhooks assinados; mapear status → feature flags (cota IA, família, etc.).
- [ ] Env: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.

### Front

- [ ] Tela planos / upgrade.
- [ ] Checkout hospedado (Stripe Checkout) ou Elements.
- [ ] Bloquear features conforme plano.

### Testes

- [ ] Webhook de `checkout.session.completed` ativa Plus.
- [ ] Cancelamento rebaixa plano.

**Done when:** pagamento teste sobe e desce plano no app.

---

## T-15 — App React Native + lojas (por último)

**Objetivo:** iOS/Android na Play Store e App Store, **reutilizando a mesma API**.

### Pré-requisitos

- [ ] T-01…T-06 e T-09 estáveis (domínio, e-mail, Apple, legal).
- [ ] Contas: [Google Play Console](https://play.google.com/console) (~US$ 25) + Apple Developer.

### Entrega técnica

- [ ] Repo `estoque-inteligente-mobile` (Expo ou RN CLI).
- [ ] Auth: Google + Apple nativos; JWT igual à API.
- [ ] Telas MVP: login, dashboard, produtos, entrada (texto/foto), baixa, lista, conta.
- [ ] Push nativo (FCM/APNs) — além ou no lugar do Web Push.
- [ ] Deep links: convite família, reset (se aplicável).
- [ ] `APP_URL` / universal links alinhados ao domínio.

### Lojas

- [ ] Ícones, screenshots, privacy nutrition labels.
- [ ] Review Apple (Sign in with Apple obrigatório se houver Google).
- [ ] Internal testing → produção.

### Testes

- [ ] Paridade fluxos críticos com PWA.
- [ ] Teste em device físico iOS e Android.

**Done when:** apps publicados (ou pelo menos internal track) consumindo a API de prod.

---

## Referência rápida — links de credenciais

| Assunto | Link |
|---------|------|
| Google OAuth (Client ID) | https://console.cloud.google.com/apis/credentials |
| Apple Developer | https://developer.apple.com |
| Sign in with Apple (web) | https://developer.apple.com/help/account/configure-app-capabilities/configure-sign-in-with-apple-for-the-web/ |
| Resend | https://resend.com |
| SendGrid | https://sendgrid.com |
| Amazon SES | https://aws.amazon.com/ses/ |
| Cloudflare R2 | https://developers.cloudflare.com/r2/ |
| AWS S3 | https://aws.amazon.com/s3/ |
| Sentry | https://sentry.io |
| Stripe | https://stripe.com |
| Vercel env | Project → Settings → Environment Variables |
| Render env / cron | Dashboard do serviço → Environment / Cron |

---

## Como usar este documento

1. Pegue um card (ex. T-02).  
2. Execute os checkboxes back → front → ops.  
3. Marque **Done when**.  
4. Só então avance o próximo ID na ordem sugerida.  

Não é obrigatório abrir cards no Trello: este arquivo **é** o backlog técnico.
