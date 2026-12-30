# 021 — Conversão das features do web

**Status:** concluída
**Contexto (módulo):** web
**Etapa:** [7](../../05-roadmap.md#etapa-7--web-em-typescript-com-contratos)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0031](../../adr/0031-organizacao-do-web-e-cliente-tipado.md), [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md)

## Problema
As telas continuam em JavaScript, com formulários em Yup e pendências de produto acumuladas durante a migração.

## Objetivo
Todo o web em TypeScript, organizado por feature, com as pendências resolvidas e sem mudar o visual.

## Requisitos funcionais
- **RF-01** — Conta, autenticação e casa convertidas, com exclusão de conta na tela.
- **RF-02** — Entrada e baixa convertidas, enviando `Idempotency-Key` na confirmação.
- **RF-03** — Produtos convertidos, com saldo alterado só por rascunho.
- **RF-04** — Lista de compras convertida, gravando a marcação dos itens e sem "(undefined sem preço)".
- **RF-05** — Financeiro, notificações, painel e assistente convertidos.
- **RF-06** — Inicialização, rotas e layout em `app/`; Yup e arquivos temporários removidos.

## Regras de negócio
- **RN-01** — Nenhuma alteração de saldo sem preview confirmado.
- **RN-02** — Excluir a conta exige confirmação explícita.
- **RN-03** — Repetir a mesma confirmação reutiliza a chave; mudar o conteúdo gera outra.

## Requisitos não funcionais
- **RNF-01** — Nenhum `.js` ou `.jsx` em `apps/web/src` e nenhum `any`.

## Critérios de aceite
- **CA-01** (RF-01, RN-02) — **Dado** a tela da conta **quando** confirmo a exclusão **então** a conta é excluída e a sessão termina.
- **CA-02** (RF-02, RN-03) — **Dado** um preview **quando** confirmo duas vezes o mesmo conteúdo **então** a mesma chave é enviada.
- **CA-03** (RF-03, RN-01) — **Dado** um produto **quando** uso um atalho, corrijo o saldo ou cadastro com quantidade **então** um rascunho é aberto e o saldo só muda após confirmar.
- **CA-04** (RF-04) — **Dado** um item da lista **quando** o marco **então** a marcação é gravada; a lista compartilhada não mostra "undefined".
- **CA-05** (RF-05) — **Dado** os testes legados dessas áreas **quando** migrados para Vitest **então** continuam passando.
- **CA-06** (RF-06, RNF-01) — **Dado** o código do web **quando** inspecionado **então** não há JavaScript nem Yup.
- **CA-07** (RF-01, RF-02, RF-03, RF-04, RF-05) — **Dado** o web local **quando** percorro os fluxos principais **então** todos funcionam.

## Fora de escopo
- Redesenho das telas.
- Atualizar as versões principais de React, MUI e Vite.

## Perguntas em aberto
- —
