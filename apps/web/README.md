# Estoque Inteligente — Client

Front-end web **mobile-first** (PWA) do Estoque Inteligente: autenticação, estoque, entrada e baixa, lista de compras, financeiro, chat, notificações, Web Push e conta familiar.

Pacote `@estoque/web` do monorepo. Consome a API em [`apps/api`](../api/README.md). Para subir o projeto inteiro, siga o [README da raiz](../../README.md). O APK é explicado no [guia do Android](./ANDROID.md).

## Stack

| Item        | Tecnologia                                             |
| ----------- | ------------------------------------------------------ |
| UI          | React 18 + Vite 8 + TypeScript                         |
| Componentes | Material UI 6 + Emotion                                |
| Fontes      | Nunito (app) + Caveat (modo paper da lista)            |
| Rotas       | react-router-dom 6                                     |
| Formulários | react-hook-form + Zod                                  |
| Feedback    | notistack                                              |
| QR          | `@zxing/browser`                                       |
| OAuth UI    | Google Identity (GIS) / botão Apple quando configurado |
| PWA / Push  | `vite-plugin-pwa` + `src/sw.ts` (injectManifest)       |
| Voz         | Web Speech API (pt-BR no browser)                      |

## Arquitetura

```
src/
  app/          # inicialização, rotas, providers e layout
  features/     # uma pasta por contexto (pages, components, lib, api)
  shared/       # ui, lib, api-client, api, session, monitoring e offline
  platform/     # storage, câmera, voz, push, login social e compartilhamento
  sw.ts         # service worker (push)
```

Fluxo típico de mutação de estoque: **captura (texto/voz/foto/QR) → chamada de parse na API → preview → confirmar** com `Idempotency-Key`. No cadastro manual e na edição de saldo, o web abre um rascunho de entrada ou de baixa.

## Como rodar

1. API local em `http://localhost:3001` **ou** API remota (ex.: Render).
2. Configure o `.env` (veja abaixo).
3. Instale e suba:

```bash
pnpm install
pnpm dev
```

Abre em **http://localhost:5173**.

| Cenário    | `VITE_API_BASE_URL`                                                   |
| ---------- | --------------------------------------------------------------------- |
| API local  | vazio — o Vite faz proxy de `/api` → `localhost:3001`                 |
| API remota | URL absoluta da API (sem barra no final), ex. `https://…onrender.com` |

Outros scripts:

```bash
pnpm build      # build de produção
pnpm preview    # serve o build
```

> Após mudar o service worker / PWA, faça hard refresh (`Ctrl+Shift+R`).

## Variáveis de ambiente

Copie `.env.example` → `.env`:

```env
VITE_API_BASE_URL=
VITE_GOOGLE_CLIENT_ID=
VITE_APPLE_CLIENT_ID=
VITE_APPLE_REDIRECT_URI=http://localhost:5173
VITE_SENTRY_DSN=
```

| Variável                                           | Uso                                         |
| -------------------------------------------------- | ------------------------------------------- |
| `VITE_API_BASE_URL`                                | Base da API; vazio = proxy em dev           |
| `VITE_GOOGLE_CLIENT_ID`                            | Exibe login Google (mesmo Client ID da API) |
| `VITE_APPLE_CLIENT_ID` / `VITE_APPLE_REDIRECT_URI` | Login Apple (quando configurado)            |
| `VITE_SENTRY_DSN`                                  | Envia erros ao Sentry; vazio = desligado    |

Sem Client IDs sociais, os botões ficam ocultos e o login e-mail/senha segue normal.

Em produção (ex.: Vercel), defina as mesmas `VITE_*` no painel e faça **redeploy** (elas entram no build).

## Rotas da aplicação

| Rota                                | Função                                                     |
| ----------------------------------- | ---------------------------------------------------------- |
| `/login`                            | E-mail/senha + Google/Apple                                |
| `/cadastro`                         | Cadastro local                                             |
| `/esqueci-senha` / `/resetar-senha` | Fluxo de reset                                             |
| `/dashboard`                        | Resumo do estoque e atalhos                                |
| `/entrada`                          | Texto, foto/QR, manual + rascunhos                         |
| `/entrada/:id/preview`              | Revisar e confirmar compra                                 |
| `/baixa`                            | Consumo por texto/voz + rascunhos                          |
| `/baixa/:id/preview`                | Revisar e confirmar baixa                                  |
| `/produtos`                         | Lista em cards + filtros                                   |
| `/produtos/novo`                    | Cadastro manual                                            |
| `/produtos/:id`                     | Detalhe, baixa, marcar acabou, histórico                   |
| `/lista-compras`                    | Lista, paper, share, estimativa de gasto                   |
| `/lista-compartilhada/:token`       | Visualização pública controlada                            |
| `/chat`                             | Assistente com CTAs para preview                           |
| `/financeiro`                       | Gastos, categorias, série, dicas                           |
| `/notificacoes`                     | Centro de alertas                                          |
| `/minha-conta`                      | Perfil, preferências, push, quiet hours, família, exclusão |
| `/conta-familiar/convite`           | Aceite de convite                                          |

## Funcionalidades (visão técnica)

- **Sessão:** JWT em `sessionStorage` via `platform.storage`; `AuthContext` hidrata o usuário.
- **Entrada/baixa:** chamadas em `shared/api/inventory.ts`; preview obrigatório antes de confirmar.
- **Offline:** `shared/offline/` guarda produtos e lista para consulta e uma fila de baixas confirmadas. Para testar no navegador, pare a API local: o service worker pode contornar o modo offline do DevTools.
- **Voz:** `SpeechTextField` / hooks de STT no browser (Chrome/Edge melhores).
- **NF-e:** leitura de QR/chave; se UF não suportada ou SEFAZ falhar, UI sugere foto.
- **Lista:** modos lista/paper; compartilhar gera link; estimativa usa `avg_unit_price`.
- **Família:** criar casa, convidar, aceitar; estoque/lista no escopo da casa.
- **Push:** toggle em Minha conta; SW escuta `push` e navega para notificações (HTTPS ou localhost; VAPID na API).
- **Proxy Vite:** em `vite.config` o `/api` local evita CORS em desenvolvimento.

## Como testar

```bash
# Testes unitários (Vitest, sem browser)
pnpm test
pnpm typecheck

# Manual sugerido
# 1. API no ar (local ou Render com CORS incluindo http://localhost:5173)
# 2. pnpm dev
# 3. Cadastro/login → entrada texto → preview → confirmar
# 4. Lista, baixa, chat, Minha conta (preferências / família)
```

Para Google em localhost: origem `http://localhost:5173` autorizada no Google Cloud Console e o mesmo Client ID na API e no client.

## Integração com a API

- Toda chamada passa por `shared/api-client` e valida a resposta com o contrato.
- Em erros HTTP, `ApiError` expõe `status`, `kind`, `errors` e `extensions`; a mensagem vem de `detail`.
- Rotas públicas (login, share, aceite de convite) vs rotas autenticadas (Bearer JWT).
- Preferências (push, quiet hours, digest) espelham `GET/PATCH /api/users/me/preferences`.

## Deploy na Vercel

Configuração do projeto `estoque-inteligente-client` (plano Hobby):

| Campo               | Valor                                                                       |
| ------------------- | --------------------------------------------------------------------------- |
| Repositório         | `devRafaCoelho/estoque-inteligente`, branch de produção `main`              |
| Root Directory      | `apps/web`, incluindo arquivos fora desse diretório                         |
| Node.js             | `26.x`                                                                      |
| Install Command     | `npx --yes pnpm@12.31.0 install --frozen-lockfile --filter @estoque/web...` |
| Build Command       | `npx --yes pnpm@12.31.0 run build`                                          |
| `VITE_API_BASE_URL` | Somente no ambiente Production                                              |

O `vercel.json` libera deploy só na `main`, para poupar a cota diária. Ao atualizar o `packageManager` da raiz, atualize também a versão do pnpm nos dois comandos.
