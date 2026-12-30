# AGENTS.md — Estoque Inteligente

App de estoque doméstico (uso pessoal) em **reestruturação por etapas**, com objetivo de aprendizado. Responder ao usuário em **português**.

## Antes de qualquer trabalho

1. Ler `docs/00-status-atual.md` (etapa atual) e, para o tema da tarefa, `docs/02-arquitetura.md` e o ADR relacionado em `docs/adr/`.
2. Implementação só a partir de uma task de `docs/specs/<NNN>-<slug>/tasks.md`. Pedido sem spec → sugerir `especificar-feature` antes de codar.
3. O agente escreve todo o código; o usuário aprova specs, revisa e decide merges (ADR-0024).

## Fluxo e skills do projeto

| Etapa | Skill | Saída |
|-------|-------|-------|
| Especificar | `especificar-feature` | `spec.md`, `design.md`, ADR se houver decisão |
| Planejar | `planejar-feature` | `tasks.md` com cards `EI-NNN` |
| Executar | `executar-feature` | Código, testes, card atualizado, commit |

Neste projeto, preferir estas skills às globais `planejar-tasks`/`executar-tasks` (feitas para Jira).

## Mapa do repositório

| Caminho | O que é | Estado |
|---------|---------|--------|
| `docs/` | Documentação (fonte da verdade do plano) | Atual |
| `legacy/api/` | API legada (Express, JS), servida como fallback dentro de `apps/api` | Legado — só muda por task |
| `apps/web/` | Web app (React + Vite, JS legado) | Atual; conversão para TypeScript na Etapa 7 |
| `apps/api/` | API NestJS com Prisma | Em produção (Docker); porta de entrada única, com os módulos `account`, `household`, `catalog`, `inventory`, `finance`, `shopping` e `dashboard` |
| `packages/contracts/`, `packages/config/` | Contratos Zod e configurações compartilhadas | Atual |
| `infra/` | Infraestrutura na AWS | Reservada para a Etapa 9 |
| `tools/` | Scripts da raiz | Atual |
| `estoque-inteligente-lading-page/` | Landing page estática (pasta local, fora do monorepo) | Fora do escopo |

## Regras que valem sempre

- **Idioma:** código, arquivos de código, rotas, tabelas e commits em inglês; docs, comentários e textos ao usuário em português (ADR-0015).
- **Produto:** nenhuma escrita de estoque sem preview confirmado; a imagem do cupom nunca é persistida (ADR-0009).
- **Arquitetura:** estilo por módulo conforme ADR-0005; módulo não importa repositório/domínio de outro; efeitos entre módulos por evento + outbox (ADR-0010).
- **Strangler Fig:** rota registrada no Nest sai do fallback sozinha; só `apps/api/src/legacy-bridge/` acessa o legado (ADR-0002).
- **Git:** branches curtas a partir da `main`, PR com CI obrigatório (ADR-0017).
- **Custo zero:** não criar recurso pago nem sugerir plano pago sem pedido explícito; na AWS, seguir a lista de proibidos de `docs/04-ambientes-e-deploy.md`.
- **Fora do escopo:** GraphQL, BFF, microsserviços, Kubernetes em produção (ADR-0014).
- **Verificação:** task só fecha com `pnpm verify` e a validação do card passando; nunca enfraquecer teste ou lint para passar.
- **Decisão nova de arquitetura** → ADR, não só comentário ou texto solto.
- **Documentação:** ao concluir uma etapa ou mudar o estado do projeto, atualizar `docs/00-status-atual.md` e os índices de `docs/specs/` e `docs/adr/`.

Regras detalhadas por área em `.cursor/rules/`.
