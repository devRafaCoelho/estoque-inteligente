# 027 — Segredos da API no SSM Parameter Store

**Status:** concluída
**Contexto (módulo):** infra
**Etapa:** [9](../../05-roadmap.md#etapa-9--aws-agendamento-filas-e-segredos)
**ADRs relacionados:** [ADR-0012](../../adr/0012-aws-serverless-always-free.md), [ADR-0034](../../adr/0034-aws-agendamento-fila-e-segredos.md)

## Problema
Os segredos da API ficam espalhados e sem uma fonte única.

## Objetivo
Guardar os segredos no SSM e sincronizá-los com o Render.

## Requisitos funcionais
- **RF-01** — Gravar e listar segredos no SSM sem expor valores.
- **RF-02** — Sincronizar os segredos com as variáveis do Render.
- **RF-03** — A documentação reflete o fim da Etapa 9.

## Regras de negócio
- **RN-01** — Só nomes conhecidos são aceitos.
- **RN-02** — A sincronização mostra o plano e só grava com `--apply`.

## Requisitos não funcionais
- —

## Critérios de aceite
- **CA-01** (RF-01, RN-01) — **Dado** um segredo **quando** gravado **então** vira `SecureString` e o valor não aparece na saída
- **CA-02** (RF-02, RN-02) — **Dado** segredos no SSM **quando** sincronizados com `--apply` **então** cada um é gravado no Render
- **CA-03** (RF-03) — **Dado** a documentação **quando** lida **então** a Etapa 9 consta como encerrada

## Fora de escopo
- Leitura do SSM na subida da API.

## Perguntas em aberto
- —
