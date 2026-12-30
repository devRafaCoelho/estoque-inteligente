# 030 — Offline parcial

**Status:** concluída
**Contexto (módulo):** web (shared, inventory, catalog)
**Etapa:** [11](../../05-roadmap.md#etapa-11--offline-parcial-opcional)
**ADRs relacionados:** [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md), [ADR-0036](../../adr/0036-offline-parcial-no-cliente.md)

## Problema
Sem conexão, o app não mostra produtos nem a lista e não permite registrar uma baixa.

## Objetivo
Consultar produtos e lista sem conexão e registrar baixas que sincronizam uma única vez.

## Requisitos funcionais
- **RF-01** — Mostrar a última cópia de produtos e da lista ativa quando a API estiver inacessível.
- **RF-02** — Avisar quando o app estiver sem conexão.
- **RF-03** — Montar, revisar e confirmar uma baixa sem conexão.
- **RF-04** — Sincronizar a fila ao voltar a conexão.
- **RF-05** — Mostrar baixas pendentes e recusadas. As recusadas podem ser revisadas, e qualquer uma pode ser descartada.

## Regras de negócio
- **RN-01** — Só baixas confirmadas no preview entram na fila.
- **RN-02** — Cada baixa sincroniza no máximo uma vez.
- **RN-03** — Cache e fila pertencem a uma pessoa.

## Requisitos não funcionais
- —

## Critérios de aceite
- **CA-01** (RF-01, RN-03) — **Dado** dados carregados antes **quando** a rede cai **então** a última cópia da mesma pessoa é devolvida
- **CA-02** (RF-02) — **Dado** a perda de conexão **quando** detectada **então** o estado offline é publicado
- **CA-03** (RF-03, RN-01) — **Dado** um rascunho local **quando** confirmado no preview **então** entra na fila
- **CA-04** (RF-04, RN-02) — **Dado** uma resposta perdida na confirmação **quando** a fila sincroniza de novo **então** repete o mesmo rascunho, corpo e chave
- **CA-05** (RF-05) — **Dado** uma baixa recusada pela API **quando** exibida **então** pode ser revisada ou descartada

## Fora de escopo
- Outras escritas offline, como entradas e edição da lista.

## Perguntas em aberto
- —
