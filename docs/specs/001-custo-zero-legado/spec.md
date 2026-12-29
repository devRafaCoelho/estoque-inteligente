# 001 — App legado no ar com custo zero

**Status:** concluída (CA-05 validado em parte no computador; ver EI-007)
**Contexto (módulo):** plataforma (versão legada)
**Etapa:** [0](../../05-roadmap.md#etapa-0--app-atual-no-ar-com-custo-zero)
**ADRs relacionados:** [ADR-0008](../../adr/0008-postgres-neon-prisma-migrations.md), [ADR-0009](../../adr/0009-imagem-do-cupom-nao-e-persistida.md), [ADR-0011](../../adr/0011-hospedagem-custo-zero-uso-pessoal.md)

## Problema
API e banco no Render só ficam ativos pagando, o que impediu o uso diário do app. Além disso, a foto do cupom é gravada em disco e não é apagada após o parse.

## Objetivo
Usar a versão legada em casa todos os dias, sem custo mensal, enquanto a reestruturação acontece.

## Requisitos funcionais
- **RF-01** — A API legada usa um PostgreSQL no Neon (branch `production`).
- **RF-02** — Os dados existentes no banco do Render são preservados no Neon (ou, se não houver dados a preservar, o schema é criado com `database.sql`).
- **RF-03** — A API roda no plano Free do Render; o web na Vercel aponta para ela.
- **RF-04** — A foto do cupom é processada em memória: nenhum arquivo é gravado em disco e `media_url` não é preenchido.
- **RF-05** — Recursos pagos do Render (Postgres e instância paga) são removidos depois da validação.

## Regras de negócio
- **RN-01** — O fluxo de entrada por foto continua gerando rascunho para revisão no preview (nenhuma escrita de estoque sem confirmação).

## Requisitos não funcionais
- **RNF-01** — Custo mensal de hospedagem = R$ 0.
- **RNF-02** — Upload de cupom continua aceitando até `UPLOAD_MAX_MB` (8 MB).
- **RNF-03** — `/health` responde sem consultar o banco.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** a API com `DATABASE_URL` do Neon **quando** ela sobe **então** `/health` responde `ok` e o log mostra as migrações de boot e os catálogos aplicados sem erro.
- **CA-02** (RF-02) — **Dado** o banco migrado **quando** comparo a contagem de linhas de cada tabela entre Render e Neon **então** os números são iguais.
- **CA-03** (RF-04, RN-01) — **Dado** uma foto de cupom **quando** envio em `POST /api/intakes/parse-image` **então** um rascunho com itens é criado, `media_url` fica nulo e nenhum arquivo aparece em `UPLOAD_DIR`.
- **CA-04** (RF-04) — **Dado** que o parse da foto falha (IA indisponível ou imagem inválida) **quando** envio a foto **então** recebo erro claro e nenhum arquivo fica em disco.
- **CA-05** (RF-03) — **Dado** o web da Vercel aberto no celular **quando** faço login, entrada por foto, baixa e abro a lista **então** tudo funciona contra a API no Render free.
- **CA-06** (RF-05, RNF-01) — **Dado** a validação concluída **quando** abro o painel do Render **então** não há Postgres nem instância paga, e a API está no plano Free.

## Fora de escopo
- Agendamento do digest e do monitor de estoque — continuam manuais até a Etapa 6.
- Qualquer refatoração ou conversão para TypeScript do legado — Etapas 2 em diante.
- Remover a coluna `media_url` — Etapa 4 (expand/contract).
- Ping para manter a API acordada — opcional, decidir depois de usar alguns dias.

## Perguntas em aberto
- —
