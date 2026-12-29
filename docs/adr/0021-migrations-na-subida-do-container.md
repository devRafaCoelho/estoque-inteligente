# ADR-0021 — Aplicar migrations na subida do container, antes de abrir a porta

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [004](../specs/004-strangler-fig/spec.md)

## Contexto
O [ADR-0008](./0008-postgres-neon-prisma-migrations.md) define que as migrations são aplicadas no deploy com `prisma migrate deploy`. No Render, o comando de pré-deploy só existe em serviços pagos, e o projeto usa o plano Free ([ADR-0011](./0011-hospedagem-custo-zero-uso-pessoal.md)). Nesse plano a instância tem 0,1 CPU e 512 MB e reinicia sempre que acorda, então rodar a CLI do Prisma em toda subida deixaria o cold start mais lento.

## Decisão
- O comando de entrada do container prepara o banco antes de iniciar a API.
- Primeiro, uma consulta simples compara as migrations da imagem com as registradas em `_prisma_migrations`. A CLI do Prisma e o seed só rodam quando há algo pendente.
- Se a preparação falhar, o container encerra com erro e a API não abre a porta.
- Migrations usam a conexão direta do Neon, sem pooler.
- A adoção inicial de um banco existente (baseline) é um passo manual e único.

Este ADR complementa o ADR-0008.

## Alternativas consideradas
- **Pré-deploy do Render** — exige plano pago.
- **Job no GitHub Actions** — guarda a credencial de produção num segundo lugar e obriga a trocar o auto-deploy do Render por um deploy hook, para a API não subir antes da migration.
- **Rodar a CLI do Prisma em toda subida** — mais simples, mas soma o custo da CLI a cada cold start.
- **Aplicar manualmente** — depende de memória e pode deixar o código à frente do banco.

## Consequências
- Positivas: custo zero; a credencial fica só no Render; código e schema andam juntos.
- Negativas / custos aceitos: a CLI do Prisma vai na imagem final; uma mudança só nos dados do seed precisa vir acompanhada de uma migration ou de execução manual; a instância antiga convive por instantes com o schema novo, o que reforça o expand/contract.
- O que faria revisitar a decisão: mais de uma instância da API ou um plano com pré-deploy.
