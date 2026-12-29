# ADR-0005 — Estilo arquitetural escolhido por módulo

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O objetivo de aprendizado poderia levar a aplicar hexagonal, DDD e CQRS em tudo. Em módulos CRUD isso é cerimônia sem ganho, e saber **quando não usar** é parte do aprendizado.

## Decisão
Cada módulo usa o estilo mais simples que resolve o seu problema, registrado no `design.md` da spec:

| Situação | Estilo | Módulos |
|----------|--------|---------|
| CRUD sem regra relevante | Camadas | `account`, `household`, `catalog` |
| Regra de negócio forte e/ou várias integrações | Hexagonal (+ DDD quando há invariantes) | `inventory`, `notifications`, `assistant` |
| Leitura agregada diferente da escrita | CQRS nível 1–2 (consultas e views) | `dashboard`, leitura de `finance` |
| Efeito colateral em outro módulo | Evento de domínio + outbox | `inventory` → `finance`, `shopping` |

Mudar o estilo de um módulo exige justificar no design (problema que surgiu).

## Alternativas consideradas
- **Hexagonal em todos os módulos** — interfaces demais para pouca regra; esconde o motivo real do padrão.
- **Camadas em todos os módulos** — o `inventory` ficaria acoplado a SQL, IA e SEFAZ, como no legado.

## Consequências
- Positivas: o código mostra por que cada padrão existe; menos boilerplate.
- Negativas: estruturas de pasta diferentes entre módulos (documentadas em [02-arquitetura.md](../02-arquitetura.md)).
- Revisitar se: um módulo em camadas ganhar regras ou integrações relevantes.
