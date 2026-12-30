# 030 — Design: Offline parcial

## Estilo arquitetural
Serviços em `shared/offline/`, usados pelos clientes de `shared/api/`.

## Modelo de domínio
Não há.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem mudanças.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Cache, conectividade e fila |
| browser | Fluxo completo com a rede desligada |

## Conceitos aplicados
- Idempotência — `06-api-rest.md` §3
- Cache HTTP — `06-api-rest.md` §9

## Decisões
1. **Nova tentativa** a cada 30 segundos enquanto houver pendências ou falta de conexão.
2. **Rascunhos locais** usam ids com prefixo `local-` na rota de preview existente.
3. **Revisar uma recusa** reaproveita o rascunho do servidor com uma chave nova.
4. **Falhas 5xx, 401, 408 e 429** mantêm a baixa pendente; as demais recusas 4xx a marcam como recusada.
5. **Aprovação** por delegação do usuário.

## Riscos
- Redes muito lentas atrasam o uso do cache.
