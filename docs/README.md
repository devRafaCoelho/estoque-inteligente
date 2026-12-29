# Estoque Inteligente — Documentação

App de **gestão de estoque doméstico** (o que tem em casa, o que está acabando, o que comprar), usado hoje **em casa, sem divulgação**.

O projeto também é um **laboratório de aprendizado**: a reestruturação acontece em etapas, cada uma aplicando conceitos de arquitetura, banco, API, cloud e observabilidade **onde eles resolvem um problema real do app**.

## Documentos

| Arquivo | Conteúdo |
|---------|----------|
| [00-status-atual.md](./00-status-atual.md) | Onde o projeto está agora e qual a próxima etapa |
| [01-produto.md](./01-produto.md) | O que o app faz, regras de produto e glossário (PT ↔ código) |
| [02-arquitetura.md](./02-arquitetura.md) | Arquitetura alvo: monorepo, módulos, estilos, contratos, web e app |
| [03-banco-de-dados.md](./03-banco-de-dados.md) | Modelo atual, mudanças planejadas, Prisma, migrations e Neon |
| [04-ambientes-e-deploy.md](./04-ambientes-e-deploy.md) | Local, hospedagem de custo zero, AWS, Android e controle de custo |
| [05-roadmap.md](./05-roadmap.md) | Etapas da reestruturação, com conceitos e critério de pronto |
| [06-aprendizado.md](./06-aprendizado.md) | Como o aprendizado funciona (modos pair/agente) e mapa de conceitos |
| [07-futuro.md](./07-futuro.md) | O que só entra se o app for vendido |
| [adr/](./adr/README.md) | Decisões de arquitetura (ADRs) |
| [specs/](./specs/README.md) | Specs, designs e tasks de cada feature/etapa |
| [historico/](./historico/) | Documentação da versão anterior (somente consulta) |

## Fluxo de trabalho

```mermaid
flowchart LR
  R[Roadmap: etapa] --> S[especificar-feature<br/>spec.md + design.md]
  S --> A{Decisão de<br/>arquitetura?}
  A -- sim --> ADR[ADR]
  A -- não --> P
  ADR --> P[planejar-feature<br/>tasks.md]
  P --> E[executar-feature<br/>modo pair ou agente]
  E --> D[Status, aprendizado<br/>e docs atualizados]
```

As três etapas são skills do projeto em `.cursor/skills/`. Regras para o agente: `AGENTS.md` (raiz) e `.cursor/rules/`.

## Convenções desta pasta

- Documentação em **português**; código, nomes de arquivos de código e rotas em **inglês** ([ADR-0015](./adr/0015-idioma-codigo-ingles-docs-portugues.md)).
- Documento descreve o **estado alvo** ou o **estado atual**, sempre dizendo qual dos dois.
- Decisão que muda arquitetura → novo ADR (não editar ADR aceito; criar outro que o substitui).
