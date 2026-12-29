# 001 — Design: App legado no ar com custo zero

## Estilo arquitetural
**Escolha:** nenhuma mudança de estilo — correção pontual no legado (camadas).
**Por quê:** a etapa só troca a infraestrutura e corrige uma regra de produto; a reestruturação começa na Etapa 1.
**Por que não algo maior:** o legado vai ser substituído (ADR-0002); investir em refatoração aqui seria retrabalho.

## Mudança de código (cupom em memória)

Repositório: `estoque-inteligente-service-api`.

| Arquivo | Hoje | Depois |
|---------|------|--------|
| `src/middlewares/uploadReceipt.js` | `multer.diskStorage` grava em `uploads/receipts/{userId}/` | `multer.memoryStorage()`; mantém filtro de tipo e limite de tamanho |
| `src/services/AiParseService.js` | `parseIntakeFromImage({ absolutePath })` lê o arquivo do disco | `parseIntakeFromImage({ buffer, mimeType, productHints })` usa o buffer recebido |
| `src/services/IntakeService.js` | Monta `mediaUrl`, apaga arquivo só em erro, guarda `storedFilename` | Sem `mediaUrl` (nulo), sem `safeUnlink`, sem `storedFilename`; passa `file.buffer` |
| `src/controllers/IntakeController.js` | Passa `req.receiptRelativePath` | Passa só `req.file` |
| `src/config/storage.js` | Diretórios de upload + `uploadMaxBytes` | Só `uploadMaxBytes` (resto removido) |
| `src/repositories/StockIntakeRepository.js` | Insere `media_url` | Continua aceitando nulo (coluna fica até a Etapa 4) |

A memória por requisição fica limitada a `UPLOAD_MAX_MB` (8 MB) e um arquivo por requisição.

## Infraestrutura

```mermaid
flowchart LR
  WEB[Web — Vercel Hobby] -->|HTTPS + JWT| API[API legada — Render Free]
  API -->|DATABASE_URL pooler + sslmode=require| NEON[(Neon — branch production)]
```

| Peça | Configuração |
|------|--------------|
| Neon | Projeto `estoque-inteligente`, Postgres na mesma major do Render (ou mais nova), região próxima à do serviço no Render; branches `production` e `dev`; URL com pooler |
| Migração de dados | `pg_dump --no-owner --no-acl` do Render → `psql` no Neon (via imagem Docker do Postgres, sem instalar cliente no Windows); dump guardado localmente como backup |
| Render | `DATABASE_URL` do Neon; instância **Free**; conferir `NODE_ENV=production`, `CORS_ORIGIN` e `APP_URL` com a URL da Vercel |
| Vercel | `VITE_API_BASE_URL` = URL do Render (sem barra final); redeploy sem cache se mudar |
| Desligamento | Apagar Postgres do Render só após CA-05 e com o dump local guardado |

O boot da API já aplica `scripts/alter_products_deleted_at.sql` e preenche os catálogos; `/health` já não consulta o banco (`src/app.js`).

## Segurança
- Connection strings e segredos só nos painéis e no `.env` local (fora do git); nunca em docs, commits ou chat.
- O dump local contém dados pessoais: guardar fora de qualquer repositório.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| browser (local) | API local apontando para o Neon `dev`: parse por foto cria rascunho e `uploads/` continua vazio; erro de parse não deixa arquivo |
| integration (manual) | Contagem de linhas por tabela Render × Neon |
| browser (produção) | Login e fluxos principais na URL da Vercel |
| device | Fluxos no celular (CA-05) |

## Conceitos aplicados
- Ambientes e variáveis de ambiente — `04-ambientes-e-deploy.md` do projeto.
- Migração de dados entre bancos (dump/restore) — `07-banco-de-dados.md` §4 (migrations, como contraste: aqui é cópia completa, não migration).

## Decisões
1. **Cópia por dump em vez de recriar** — preserva os dados reais; recriar só se o banco do Render já não existir.
2. **Branch `dev` no Neon para o teste local** — evita testar a mudança de código direto no banco de uso diário.

## Riscos
- Banco do Render expirado ou inacessível — mitigação: recriar com `database.sql` (perde dados antigos).
- Cold start do Render free (~1 min) — aceito; ping opcional depois.
- Diferença de versão do Postgres — mitigação: usar `pg_dump` da mesma major do servidor de origem.
