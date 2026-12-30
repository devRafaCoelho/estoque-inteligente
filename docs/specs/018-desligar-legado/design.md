# 018 — Design: Desligar a API legada

## Estilo arquitetural
Não se aplica: é uma spec de plataforma que conclui o Strangler Fig previsto no [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md).

**Escolhas técnicas:** `server.ts` passa a expor o servidor HTTP do próprio Nest, mantendo o desligamento gracioso de `startup/shutdown.ts`. O tratamento que mantinha o processo vivo após erros não capturados existia por causa do legado e sai junto; o Node volta ao comportamento padrão e o Render reinicia o container.

## Modelo de domínio
Não há.

## Contratos da API
Nenhuma rota nova. `/api-docs`, a documentação do legado, passa a responder `404`; vale `/api/docs`.

## Banco
Nenhuma migration. A adoção da baseline em bancos antigos continua em `tools/db-setup.mjs`.

## Observabilidade
- Logs: o campo `upstream` sai do log de requisição.
- Métricas: Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Tokens HS256 no formato legado e regras de arquitetura |
| integration | Servidor, fluxo ponta a ponta contra o processo compilado |
| manual | Ausência de referências e teste da imagem |
| browser | Fluxos principais no web local |

## Conceitos aplicados
- Strangler Fig — Martin Fowler, "StranglerFigApplication" — remoção do fallback.
- Docker e graceful shutdown — `05-docker-kubernetes.md` §2 — imagem e servidor sem o legado.

## Decisões
1. **Testes de paridade com o legado** que só comparavam as duas aplicações saem. Os que provam comportamento da API (upload em memória, CORS, compatibilidade de sessão, adoção da baseline) ficam, com dados fixos no lugar do código legado.
2. **O fluxo ponta a ponta** do legado é preservado em `tools/api-flow.mjs`.
3. **`products` continua dividida por colunas.** Separar o saldo exigiria reescrever consultas de vários módulos sem ganho atual.
4. **Aprovação** por delegação do usuário.

## Riscos
- Reverter para uma versão com legado continua possível, porque o schema não muda.
