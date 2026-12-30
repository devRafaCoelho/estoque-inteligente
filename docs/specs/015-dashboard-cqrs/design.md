# 015 — Design: Painel com consultas dedicadas

## Estilo arquitetural
**Escolha:** CQRS nível 1, só com o lado de consulta.
**Por quê:** o painel apenas lê e devolve os dados no formato da tela.
**Por que não camadas:** um service entre controller e consulta só repassaria a chamada. **Por que não views ou projeção:** cada consulta serve a uma única tela e é barata com os índices atuais.

## Estrutura

```
modules/dashboard/
├── dashboard.module.ts
├── dashboard.controller.ts
├── dashboard-stats.query.ts
└── dashboard.collaborators.ts   # DashboardAlertsRefresh
```

## Modelo de domínio
Não há. A consulta lê `products` e `notifications` ([ADR-0029](../../adr/0029-consultas-de-leitura-entre-contextos.md)).

## Contratos da API
| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/api/dashboard/stats` | — | `DashboardStatsResponse` | 401 | — |

Schemas em `packages/contracts/src/dashboard.ts`. `criticalProducts` reutiliza `Product`.

## Banco
- **Migrations e índices:** nenhum novo.
- **Consultas:** contagens com `COUNT(*) FILTER`, críticos com `ORDER BY … LIMIT 4` e alertas não lidos com a contagem total na mesma consulta.
- Sem transação: pequenas diferenças entre as consultas são aceitáveis num resumo.

## Saída do legado
Saem rota, controller e `DashboardService`.

## Observabilidade
- **Logs:** `dashboard.alerts_failed` com `userId` e o nome do erro.
- **Métricas:** Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| integration | Consulta, escopo e número de comandos |
| contract | Rota no processo único e falha da reavaliação |
| browser | Painel, financeiro e lista no web local |

## Conceitos aplicados
- CQRS — `04-arquitetura.md` §5 — `DashboardStatsQuery`.
- N+1 e SQL fora do ORM — `07-banco-de-dados.md` §4 — agregação no banco.

## Decisões
1. **Reavaliação antes da leitura** até a Etapa 6 ([ADR-0029](../../adr/0029-consultas-de-leitura-entre-contextos.md)).
2. **Desempate por nome e id** nos críticos, para uma ordem estável.
3. **A validação no navegador das quatro specs** acontece junta, no fim da etapa.

## Riscos
- A regra de situação do estoque fica repetida em SQL — um teste compara o resultado com o do catálogo.
