# Templates — spec, design e ADR

## spec.md

```markdown
# <NNN> — <Título da feature>

**Status:** rascunho | aprovada | em execução | concluída
**Contexto (módulo):** estoque | intake | lista | financeiro | casa | notificações | conta | plataforma
**Etapa:** [<N>](../../05-roadmap.md#...)
**ADRs relacionados:** — | [ADR-0003](../../adr/0003-....md)

## Problema
1–3 frases: o que dói hoje e para quem.

## Objetivo
O que muda para o usuário quando estiver pronto.

## Requisitos funcionais
- **RF-01** — <o sistema deve ...>
- **RF-02** — ...

## Regras de negócio
- **RN-01** — <regra do domínio, ex.: baixa maior que o estoque exige aviso no preview>

## Requisitos não funcionais
- **RNF-01** — <mensurável: p95, limite, segurança, privacidade>

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** <estado> **quando** <ação> **então** <resultado observável>
- **CA-02** (RF-01, RN-01) — ...

## Fora de escopo
- <item> — motivo

## Perguntas em aberto
- — | <pergunta> (dono: usuário)
```

## design.md

```markdown
# <NNN> — Design: <Título>

## Estilo arquitetural
**Escolha:** camadas | hexagonal | CQRS leitura | evento + outbox
**Por quê:** <motivo ligado ao problema>
**Por que não <alternativa mais simples / mais complexa>:** <motivo>

## Modelo de domínio
- Entidades / agregados: <ex.: Intake (raiz) + IntakeItem>
- Value objects: <ex.: Quantity(valor, unidade), Money(valor, BRL)>
- Invariantes: <ex.: intake confirmado é imutável>
- Eventos de domínio: <ex.: IntakeConfirmed { intakeId, householdId }>

## Portas e adapters (se hexagonal)
| Porta | Tipo | Adapters |
|-------|------|----------|
| `ReceiptParser` | saída | `GeminiReceiptParser`, `HeuristicReceiptParser` |

## Contratos da API
| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| POST | `/api/intakes/{id}/confirm` | — | `IntakeDetail` | 404, 409 | sim (`Idempotency-Key`) |

Schemas em `packages/contracts` (Zod): <nomes>.

## Banco
- Migrations: <tabelas/colunas novas ou alteradas>
- Índices: <quais e por quê (consulta que atendem)>
- Transação / concorrência: <onde e qual estratégia: lock de linha, versão otimista>
- Triggers / views: <se houver, e por que no banco e não na aplicação>

## Observabilidade
- Logs: <eventos relevantes, campos>
- Métricas: <técnica e de negócio>

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | regras do domínio / casos de uso com adapters em memória |
| integration | repositório Prisma contra Postgres real |
| contract | resposta da API bate com o schema Zod |
| browser / device | fluxo ponta a ponta, quando o aceite exigir |

## Conceitos aplicados
- <Conceito> — `<arquivo do material>` §<seção> — <onde aparece no design> (mapa em `docs/06-aprendizado.md`)

## Decisões
1. **<Tema>** — decisão e motivo.

## Riscos
- <risco> — mitigação
```

## ADR (`docs/adr/<NNNN>-<slug>.md`)

```markdown
# ADR-<NNNN> — <Decisão em uma frase>

**Status:** proposta | aceita | substituída por ADR-<NNNN>
**Data:** <AAAA-MM-DD>
**Origem:** spec <NNN> | conversa | refatoração

## Contexto
Forças em jogo: problema, restrições (custo zero, uso pessoal, aprendizado), requisitos.

## Decisão
O que foi decidido, de forma afirmativa.

## Alternativas consideradas
- **<Alternativa>** — por que não.

## Consequências
- Positivas: ...
- Negativas / custos aceitos: ...
- O que faria revisitar a decisão: ...
```
