# 019 — Design: Base TypeScript do web

## Estilo arquitetural
Não se aplica: é infraestrutura do front. As escolhas estão no [ADR-0031](../../adr/0031-organizacao-do-web-e-cliente-tipado.md).

## Modelo de domínio
```
apps/web/src/
  app/        # inicialização, rotas e layout
  features/   # account, catalog, inventory, shopping, finance, notifications, dashboard, assistant
  shared/     # api-client, api, session, ui, lib, monitoring
  platform/   # recursos do dispositivo
```

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sentry carregado sob demanda, com o `X-Request-Id` da resposta como tag.
- Sem Session Replay e sem rastreamento de desempenho no navegador.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Cliente HTTP, mensagens de erro, limpeza de eventos e utilitários |
| manual | Build e lint de arquitetura |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — `tsc`, lint e fronteiras no web.
- Erros RFC 9457 — `06-api-rest.md` §5 — `ApiError` e mensagens.
- Observabilidade no front — `08-observabilidade.md` §12 — Sentry e tela de recuperação.

## Decisões
1. **Imports relativos**, que o dependency-cruiser resolve sem configuração extra.
2. **Arquivos de reexportação temporários** nos caminhos antigos mantêm as telas ainda em JavaScript funcionando.
3. **Previews da Vercel desligados**: eles não acessam a API e consumiram o limite diário de deploys.
4. **`noUncheckedIndexedAccess` desligado no web**, mantendo `strict`. Ligá-lo acrescentaria muitas checagens sem efeito prático no código convertido.
5. **Aprovação** por delegação do usuário.

## Riscos
- A API de produção estava numa versão anterior ao fim da Etapa 6. Respostas legadas fora do contrato falham até o deploy.
