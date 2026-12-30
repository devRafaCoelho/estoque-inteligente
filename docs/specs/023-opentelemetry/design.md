# 023 — Design: Traces com OpenTelemetry e Sentry na API

## Estilo arquitetural
Código transversal em `shared/telemetry`. Adapters dos módulos usam funções simples para abrir spans.

## Modelo de domínio
Não há.

## Contratos da API
Nenhuma rota nova.

## Banco
Coluna opcional `trace_parent` em `outbox_events`.

## Observabilidade
- Spans HTTP, `db.*`, `ai.*`, `sefaz.request` e `outbox.deliver`.
- Logs com `traceId` e `spanId`.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Configuração, spans, limpeza de dados e envio ao Sentry |
| integration | Trace completo com banco e IA falsa |

## Conceitos aplicados
- Logs e traces — `08-observabilidade.md` §2, §4
- OpenTelemetry — `08-observabilidade.md` §5

## Decisões
1. **`/health` fica fora** dos traces.
2. **Erros de domínio esperados**, como IA não configurada, não vão ao Sentry.
3. **Mensagens de erros do Prisma** são omitidas no Sentry, pois podem conter valores.
4. **Aprovação** por delegação do usuário.

## Riscos
- Perda do contexto assíncrono em algum middleware; o teste de integração cobre o caminho principal.
