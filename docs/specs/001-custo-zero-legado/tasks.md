# 001 — Tasks: App legado no ar com custo zero

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branch:** `spec/001-custo-zero-legado` no repositório `estoque-inteligente-service-api` (a partir de `main`; já mergeada)
**Ambiente de validação:** local (API) com Neon `dev`; produção pessoal (Render free + Vercel + Neon `production`); celular
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-002, EI-005 |
| CA-02 | EI-003 |
| CA-03 | EI-001, EI-004 |
| CA-04 | EI-001, EI-004 |
| CA-05 | EI-006, EI-007 |
| CA-06 | EI-008 |

---

## Banco

- [x] **EI-002. Criar projeto no Neon com branches `production` e `dev`**
  - **Atende:** CA-01 (RF-01)
  - **Camada:** infra
  - **Modo:** agente (painel no browser; usuário faz login)
  - **Depende de:** —
  - **Problema:** não existe banco gratuito para o app.
  - **Onde:** console do Neon.
  - **Fix:** criar projeto `estoque-inteligente` (região próxima ao serviço do Render, Postgres na mesma major do Render ou mais nova); criar branch `dev`; obter URLs com pooler das duas branches.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** `SELECT 1` funciona nas duas branches.
  - **Validação:** integration
  - **Teste:**
    1. Conexão na branch padrão responde.
    2. Mesmo para a branch `dev`.
  - **Done:** projeto `estoque-inteligente`, AWS US West 2 (Oregon, mesma região do Render), Postgres 17, banco `estoque_inteligente`. Branch padrão se chama `production` (nome do Neon); `dev` criada a partir dela, sem expiração.
  - **Resultado:** pass — as duas branches respondem (Postgres 17.11) com o driver `pg`.
  - **Achados:** URLs guardadas em `~/.estoque-inteligente-secrets/` (fora dos repositórios), com `sslmode=verify-full`. O `psql` do Windows não valida o certificado com `verify-full` sem `root.crt`; usar o Node (`pg`) para tarefas administrativas.

- [x] **EI-003. Preparar o banco do Neon**
  - **Atende:** CA-02 (RF-02)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-002
  - **Problema:** os dados reais estavam no Postgres do Render.
  - **Onde:** Neon `production`; depois `dev` criada a partir dela.
  - **Fix:** previsto `pg_dump` do Render → Neon; como o banco do Render não existe mais, aplicar `database.sql` + rotinas de boot.
  - **Precedente:** `docs/historico/DATABASE.md`.
  - **Conceito:** —
  - **Aceite:** schema completo e catálogos no Neon.
  - **Validação:** integration
  - **Teste:**
    1. Contar tabelas e extensões.
    2. Contar catálogos.
  - **Done:** `database.sql` aplicado na `production`; `ensureSchemaMigrations` e `ensureReferenceData` executados; `dev` criada depois, herdando tudo.
  - **Resultado:** pass — 27 tabelas, extensões `pgcrypto` e `pg_trgm`, 9 categorias, 10 unidades, 27 UFs.
  - **Achados:** o Postgres grátis do Render já tinha expirado e sido apagado (sem dados a migrar). Por decisão do usuário, começa-se com banco vazio. O banco local (PostgreSQL 17 instalado, parado) não foi migrado.

## API legada

- [x] **EI-001. Processar a foto do cupom em memória**
  - **Atende:** CA-03, CA-04 (RF-04, RN-01)
  - **Camada:** api (legado)
  - **Modo:** agente
  - **Depende de:** —
  - **Problema:** a foto era gravada em `uploads/receipts/` e não era apagada após o parse.
  - **Onde:** `src/middlewares/uploadReceipt.js`, `src/services/AiParseService.js`, `src/services/IntakeService.js`, `src/controllers/IntakeController.js`, `src/config/storage.js`, `src/config/env.js`.
  - **Fix:** `multer.memoryStorage()`; `parseIntakeFromImage` recebe `buffer`; `parseReceiptPhoto` sem `mediaUrl`/`safeUnlink`/`storedFilename`; controller passa só `req.file`; `storage.js` reduzido a `uploadMaxBytes`; `UPLOAD_DIR` removido.
  - **Precedente:** padrão de erro com `AppError` desses arquivos.
  - **Conceito:** —
  - **Aceite:** nenhum uso de disco para o cupom; testes existentes passando.
  - **Validação:** unit (testes existentes) + browser na EI-004
  - **Teste:**
    1. Rodar os scripts `npm run test:*` que não dependem de banco.
    2. `rg "diskStorage|receiptsDirForUser|absoluteFromRelative|safeUnlink" src` sem resultados.
  - **Done:** commit `eb30636` (`fix(intake): process receipt photo in memory without persisting it [EI-001]`), merge `3441975` em `main`.
  - **Resultado:** pass — 12/12 scripts de teste sem banco passando; busca sem resultados; app carrega.
  - **Achados:** 4 fotos antigas de cupom em `uploads/receipts/` (testes locais anteriores) apagadas com autorização do usuário.

- [x] **EI-004. Validar localmente a API contra o Neon `dev`**
  - **Atende:** CA-03, CA-04 (RF-04)
  - **Camada:** api (legado)
  - **Modo:** agente
  - **Depende de:** EI-001, EI-003
  - **Problema:** a mudança precisava ser provada antes do deploy.
  - **Onde:** `.env` local da API (`DATABASE_URL` = Neon `dev`; backup do `.env` anterior em `.estoque-inteligente-secrets/api.env.backup`).
  - **Fix:** subir a API localmente e exercitar `POST /api/intakes/parse-image` por HTTP.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** rascunho com itens, `media_url` nulo, nenhum arquivo em disco; erros sem arquivo.
  - **Validação:** integration (HTTP local; o web não foi necessário para provar o aceite)
  - **Teste:**
    1. Cadastro de usuário de teste → foto de cupom → rascunho.
    2. Conferir `media_url` no banco e a pasta `uploads/`.
    3. Arquivo não-imagem e imagem inválida → erro, sem arquivo.
  - **Done:** API local na porta 3099 contra Neon `dev`.
  - **Resultado:** pass — boot ok (migração + catálogos); cupom real → `201`, rascunho `draft` com 4 itens, `mediaUrl` nulo, `raw_payload` sem `storedFilename`; não-imagem → `400`; imagem inválida → `422`; `uploads/` com 4 arquivos antes e depois (nenhum novo).
  - **Achados:** primeira tentativa recebeu `503` do Gemini (sobrecarga do serviço de IA); repetição funcionou. Usuário de teste `teste-ei004-*@example.com` ficou no Neon `dev`.

## Produção

- [x] **EI-005. Render: apontar para o Neon e deploy**
  - **Atende:** CA-01 (RF-01, RF-03)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-004
  - **Problema:** a API em produção apontava para o Postgres do Render, que não existe mais.
  - **Onde:** painel do serviço `estoque-inteligente-service-api` no Render.
  - **Fix:** `DATABASE_URL` = Neon `production`; merge em `main` (auto-deploy).
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** deploy concluído; `/health` ok; banco respondendo.
  - **Validação:** browser + HTTP
  - **Teste:**
    1. `/health` → `{"status":"ok"}`.
    2. Login com usuário inexistente → `401` (banco consultado), não `500`.
  - **Done:** instância já estava no plano **Free**; `NODE_ENV=production`; `APP_URL` e `CORS_ORIGIN` já apontavam para a Vercel. `DATABASE_URL` atualizada.
  - **Resultado:** pass — `/health` ok; login inexistente → `401 Credenciais inválidas`.
  - **Achados:**
    - Durante a automação do painel, a URL do banco (com senha) apareceu num retrato da página; a senha do usuário do banco foi **trocada nas duas branches** (`ALTER ROLE` via `pg`) e o Render e o `.env` local atualizados. A senha antiga é rejeitada.
    - O campo de valor da `DATABASE_URL` no Render é um `textarea` que só registra a troca com o segredo aberto; preencher por script precisa abrir o segredo e usar inserção de texto nativa.
    - Logs do Render mostram falha de conexão SMTP com `smtp.gmail.com:587` (timeout / `ENETUNREACH`): e-mails (boas-vindas, reset, convite) provavelmente não saem do Render free. Ver follow-up.
    - Como o cadastro espera o envio de boas-vindas (timeout de 20 s), `SMTP_HOST` foi removido do Render: sem SMTP, a API grava o e-mail como prévia e responde na hora. Cadastro em produção medido: `201` em ~1,1 s (usuário de teste removido em seguida).

- [x] **EI-006. Vercel: conferir o web em produção**
  - **Atende:** CA-05 (RF-03)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-005
  - **Problema:** o web precisa apontar para a API correta.
  - **Onde:** `https://estoque-inteligente-client.vercel.app`.
  - **Fix:** nenhum necessário.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** web aponta para a API e o CORS permite a origem.
  - **Validação:** HTTP
  - **Teste:**
    1. Site responde `200`.
    2. Preflight CORS da origem da Vercel → `204` com `access-control-allow-origin` correto; bundle aponta para a URL do Render.
  - **Done:** —
  - **Resultado:** pass — site `200`; preflight `204` com a origem da Vercel; bundle aponta para `https://estoque-inteligente-service-api.onrender.com`.
  - **Achados:** o login real fica para a EI-007 (o banco é novo; é preciso criar a conta).

- [x] **EI-007. Teste no celular**
  - **Atende:** CA-05 (RF-03, RN-01)
  - **Camada:** web (legado)
  - **Modo:** agente (usuário executa e relata)
  - **Depende de:** EI-006
  - **Problema:** o uso real é no celular.
  - **Onde:** URL da Vercel no navegador do celular.
  - **Fix:** —
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** cadastro/login, entrada por foto, baixa e lista funcionam.
  - **Validação:** device
  - **Teste:**
    1. Criar conta (banco novo) → Entrada por foto de um cupom real → confirmar no preview.
    2. Registrar uma baixa → abrir a lista de compras.
  - **Done:** roteiro completo em produção. Baixa e lista ficaram como follow-up no fechamento da etapa e foram conferidas depois, no mesmo dia, pelo Chrome do computador, a pedido do usuário.
  - **Resultado:** pass (aceito pelo usuário no computador) — em 2026-12-29, `/health` respondeu `200` e o Neon `production` tinha 1 conta (criada em 2026-11-12) e 1 entrada por foto confirmada em 2026-11-19. O banco não informa se esse uso foi pelo celular. Depois, no Chrome: a baixa por texto gerou um rascunho sem alterar o saldo; após **Confirmar baixa**, o saldo caiu de 2 para 1 e o movimento foi gravado. **Gerar lista automática** criou 8 itens, incluindo o produto baixado, e a lista continuou lá após recarregar a página.
  - **Achados:** o preview manteve a unidade lida no texto (`pct`) para um produto em `un`, como prevê a decisão 5 do [design da spec 010](../010-baixa/design.md). A auditoria de saldo saiu como `unattributed`, o esperado enquanto a baixa estiver no legado.

- [x] **EI-008. Remover recursos pagos do Render**
  - **Atende:** CA-06 (RF-05, RNF-01)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** —
  - **Problema:** o Postgres do Render geraria cobrança.
  - **Onde:** painel do Render.
  - **Fix:** nada a remover.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** painel sem recursos pagos; API no plano Free.
  - **Validação:** browser
  - **Teste:**
    1. Lista de serviços do Render sem Postgres.
    2. Serviço da API com plano Free.
  - **Done:** —
  - **Resultado:** pass — nenhum Postgres no workspace; `estoque-inteligente-service-api` no plano Free.
  - **Achados:** o workspace tem outro serviço Free; as horas grátis do Render são por workspace, mas ambos dormem quando ociosos.

---

## Decisões tomadas
1. **Tasks de infraestrutura em modo `agente`** — sem conceito novo de arquitetura a praticar.
2. **Teste local contra o Neon `dev`** — protege o banco de uso diário.
3. **Banco começa vazio** — o banco do Render expirou; o usuário optou por não migrar o banco local.
4. **Branch padrão do Neon mantém o nome `production`** — nome criado pelo Neon; docs ajustados.
5. **E-mail adiado** — o Render Free bloqueia SMTP. `SMTP_HOST` saiu do Render e o envio real só volta quando houver domínio próprio ([ADR-0018](../../adr/0018-email-adiado-ate-dominio-proprio.md)).
6. **Etapa encerrada com a EI-007 parcial** — a pedido do usuário, para seguir para a Etapa 1. Conta e entrada por foto já funcionaram em produção; baixa e lista ficam como follow-up.
7. **Baixa e lista conferidas no Chrome do computador** — o usuário autorizou fazer o restante da EI-007 por ali. O uso em aparelho real volta na Etapa 10 (app Android).

## Fora de escopo
- Agendamento de digest/monitor — Etapa 6.
- Remover `media_url` do schema — Etapa 4.

## Follow-ups
- [x] **Ping no `/health`** — decidir após alguns dias de uso (origem: spec). Decidido em 2026-12-29: sem ping (ver [04-ambientes-e-deploy.md](../../04-ambientes-e-deploy.md)).
- [>] **E-mail em produção** — adiado até existir domínio próprio; a direção é o Resend pela API HTTP (EI-005, [ADR-0018](../../adr/0018-email-adiado-ate-dominio-proprio.md)). Especificar antes de mudar.
- [x] **Teste de baixa e lista no celular** — conferir os dois fluxos em produção (EI-007). Conferido em 2026-12-29 no Chrome do computador, a pedido do usuário.
