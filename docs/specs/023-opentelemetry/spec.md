# 023 — Traces com OpenTelemetry e Sentry na API

**Status:** concluída
**Contexto (módulo):** shared, inventory, assistant
**Etapa:** [8](../../05-roadmap.md#etapa-8--observabilidade-completa)
**ADRs relacionados:** [ADR-0013](../../adr/0013-observabilidade.md), [ADR-0033](../../adr/0033-telemetria-explicita-e-opcional.md)

## Problema
Os logs mostram que uma requisição falhou ou demorou, mas não onde o tempo foi gasto nem o que aconteceu depois, no outbox.

## Objetivo
Rastrear cada requisição do HTTP ao banco e à IA, ligando logs e erros pelo mesmo id.

## Requisitos funcionais
- **RF-01** — Exportar traces, métricas e logs por OTLP quando configurado.
- **RF-02** — Criar um span por requisição HTTP, com filhos para banco, IA e SEFAZ.
- **RF-03** — Incluir o trace id nos logs e usá-lo como id de correlação.
- **RF-04** — Continuar o trace na entrega de eventos do outbox.
- **RF-05** — Enviar erros inesperados ao Sentry com o trace id.

## Regras de negócio
- **RN-01** — Telemetria não carrega conteúdo do usuário, parâmetros de SQL, query strings nem tokens.

## Requisitos não funcionais
- **RNF-01** — Sem configuração, nada é exportado e o SDK não é carregado.
- **RNF-02** — O desligamento envia a telemetria pendente.

## Critérios de aceite
- **CA-01** (RF-01, RNF-01, RNF-02) — **Dado** a telemetria desligada **quando** a API sobe **então** nenhum exportador é criado
- **CA-02** (RF-02, RN-01) — **Dado** uma requisição que consulta o banco e a IA **quando** atendida **então** os spans de banco e IA pertencem ao trace da requisição, sem dados sensíveis
- **CA-03** (RF-03) — **Dado** uma requisição rastreada **quando** registrada no log **então** o log traz `traceId` igual ao `X-Request-Id` gerado
- **CA-04** (RF-04) — **Dado** um evento gravado numa requisição **quando** entregue **então** o span da entrega continua o trace de origem
- **CA-05** (RF-05, RN-01) — **Dado** um erro inesperado **quando** tratado pelo filtro **então** o Sentry recebe o erro com o trace id e sem dados pessoais

## Fora de escopo
- Traces iniciados no navegador.
- Amostragem parcial: o volume doméstico cabe na cota gratuita.

## Perguntas em aberto
- —
