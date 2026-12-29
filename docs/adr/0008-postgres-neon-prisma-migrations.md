# ADR-0008 — PostgreSQL no Neon com Prisma e migrations versionadas

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O banco está no Render (pago para ficar ativo), o schema é um `database.sql` único sem histórico e o acesso é SQL manual com `pg`. O Supabase não é opção (limite de projetos atingido). O schema usa `pgcrypto` e `pg_trgm`.

## Decisão
- **Neon** (plano gratuito) como Postgres: branch `production` (padrão do Neon) para uso diário e `dev` para desenvolvimento.
- **Prisma** como ORM, partindo de `prisma db pull` e uma migration **baseline** marcada como aplicada (nada é recriado).
- Toda mudança de schema é migration versionada, aplicada no deploy (`prisma migrate deploy`); durante a coexistência com o legado, padrão expand/contract.
- SQL direto tipado (`$queryRaw`) onde o Prisma não ajuda: `pg_trgm`, agregações, atualizações atômicas de saldo.
- Testes automatizados usam Postgres em container, não o Neon.

## Alternativas consideradas
- **Render Postgres free** — expira após cerca de 30 dias.
- **TypeORM** — muito usado com Nest, mas tipagem mais fraca e decorators nas entidades acoplam o domínio ao ORM.
- **Drizzle / Kysely** — ótimos e mais próximos do SQL; Prisma foi escolhido por ser o mais pedido no mercado e pela introspecção do schema existente.
- **Manter `pg` puro** — sem tipos nem migrations.

## Consequências
- Positivas: custo zero; schema com histórico; tipos gerados; branches do Neon para testar migrations com dados reais.
- Negativas: limites do plano gratuito (armazenamento e horas de processamento); Prisma esconde SQL (risco de N+1, mitigado por revisão e logs de query).
- Revisitar se: os limites do Neon free forem atingidos ou o Prisma atrapalhar consultas críticas.
