# 019 — Base TypeScript do web

**Status:** concluída
**Contexto (módulo):** web (plataforma)
**Etapa:** [7](../../05-roadmap.md#etapa-7--web-em-typescript-com-contratos)
**ADRs relacionados:** [ADR-0003](../../adr/0003-monorepo-com-contratos-compartilhados.md), [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0013](../../adr/0013-observabilidade.md), [ADR-0031](../../adr/0031-organizacao-do-web-e-cliente-tipado.md)

## Problema
O web está em JavaScript, fora do lint e sem ligação com os contratos da API. Erros inesperados no navegador não são registrados.

## Objetivo
Ter TypeScript estrito, cliente HTTP tipado, tratamento de erros RFC 9457, monitoramento e a base compartilhada convertida.

## Requisitos funcionais
- **RF-01** — O web compila com TypeScript estrito e passa por lint, formatação e Vitest.
- **RF-02** — O cliente HTTP valida cada resposta com o schema de `packages/contracts`.
- **RF-03** — Erros RFC 9457 são exibidos a partir de `detail`, com os erros de campo.
- **RF-04** — Erros inesperados são enviados ao Sentry quando há DSN configurado, e uma falha de renderização mostra uma tela de recuperação.
- **RF-05** — Componentes, utilitários, sessão e chamadas à API compartilhados ficam em `shared/`, convertidos.
- **RF-06** — A Vercel publica só a `main`.

## Regras de negócio
- **RN-01** — Um `401` fora das rotas de credencial encerra a sessão.
- **RN-02** — O monitoramento não envia dados pessoais nem tokens presentes em URLs.

## Requisitos não funcionais
- **RNF-01** — O build da Vercel continua funcionando com o comando atual.
- **RNF-02** — Sem DSN, o código do Sentry não é carregado.

## Critérios de aceite
- **CA-01** (RF-01, RNF-01) — **Dado** o repositório **quando** `pnpm verify` e o build do web rodam **então** o TypeScript do web é checado e o build gera os contratos antes.
- **CA-02** (RF-02) — **Dado** uma resposta fora do contrato **quando** o cliente a recebe **então** rejeita com erro tratado e reporta a falha.
- **CA-03** (RF-03) — **Dado** um Problem Details com `errors` **quando** a tela pede a mensagem **então** recebe `detail` e as mensagens dos campos.
- **CA-04** (RN-01) — **Dado** um `401` numa rota protegida **quando** o cliente o recebe **então** a sessão é encerrada; no login, não.
- **CA-05** (RF-04, RN-02, RNF-02) — **Dado** um evento de erro **quando** é preparado para envio **então** tokens e query strings foram removidos; sem DSN nada é iniciado.
- **CA-06** (RF-05) — **Dado** o código compartilhado **quando** o lint de arquitetura roda **então** ele não depende de features nem de `app/`.
- **CA-07** (RF-06) — **Dado** a configuração da Vercel **quando** lida **então** só a branch `main` gera deploy.

## Fora de escopo
- Conversão das telas de cada feature — spec 021.
- Remoção dos campos legados na API — spec 022.

## Perguntas em aberto
- —
