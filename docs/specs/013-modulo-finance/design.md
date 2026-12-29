# 013 — Design: Módulo financeiro

## Estilo arquitetural
**Escolha:** camadas na escrita, acionada por evento, e CQRS nível 2 na leitura.
**Por quê:** a escrita é uma única operação simples, enquanto a leitura agrega por mês e categoria e cruza dados de produtos.
**Por que não só camadas:** misturaria relatórios e gravação no mesmo repositório. **Por que não hexagonal ou CQRS nível 3:** não há integrações nem invariantes fortes, e um banco de leitura separado só traria custo.

## Estrutura

```
modules/finance/
├── finance.module.ts
├── finance.controller.ts
├── purchase.consumer.ts     # escrita: IntakeConfirmed → gasto
├── purchase.repository.ts
├── queries/
│   ├── finance.queries.ts   # SQL sobre as views
│   ├── finance-period.ts    # meses, variação e projeção
│   └── finance-tips.ts      # regras das dicas
└── finance-reader.ts        # monta as respostas; serviço público
```

## Modelo de domínio
- Entidades: `Purchase` e suas linhas, sem agregado.
- Invariantes: um gasto por entrada; o total é a soma das linhas em centavos.
- Eventos: consome `IntakeConfirmed` como `finance.record-purchase`.

## Contratos da API
| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/api/finance/summary` | — | `FinanceSummaryResponse` | 401 | — |
| GET | `/api/finance/by-category` | `FinanceMonthQuery` | `FinanceByCategoryResponse` | 401, 422 | — |
| GET | `/api/finance/series` | `FinanceYearQuery` | `FinanceSeriesResponse` | 401, 422 | — |
| GET | `/api/finance/tips` | `FinanceMonthQuery` | `FinanceTipsResponse` | 401, 422 | — |

Schemas em `packages/contracts/src/finance.ts`.

## Banco
- **Migration `add_finance_views`:**
  - `v_monthly_spend (user_id, month, total, purchases_count)`
  - `v_monthly_spend_by_category (user_id, month, category, total, lines_count)`
  - `v_product_consumption_cost`, com produtos ativos que têm preço e consumo, custo semanal e situação do estoque ([ADR-0029](../../adr/0029-consultas-de-leitura-entre-contextos.md)).
- **Índices:** nenhum novo. `idx_purchases_user_date` e `idx_purchase_items_purchase` atendem as views.
- **Transação:** o gasto e suas linhas entram na transação da entrega, com `ON CONFLICT DO NOTHING`.
- As views agrupam por `user_id`; a consulta soma os membros do escopo. Ficam fora do `schema.prisma`.

## Saída do legado
Saem rotas, controller, `FinanceService`, `PurchaseRepository`, `financeTips`, `dateRange` e o consumidor transitório. `ChatQueriesBridge` entrega ao assistente as leituras do módulo novo.

## Observabilidade
- **Logs:** `finance.purchase_recorded` com ids e contagem de linhas.
- **Métricas:** Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Períodos, variação, projeção e dicas |
| integration | Views, gravação idempotente e número de consultas |
| contract | As quatro rotas e o assistente no processo único |
| browser | Tela do financeiro no fim da etapa |

## Conceitos aplicados
- CQRS — `04-arquitetura.md` §5 — separação entre `purchase.consumer` e `queries/`.
- Views — `07-banco-de-dados.md` §1 — views mensais.
- Eventos de domínio — `04-arquitetura.md` §7 — consumidor de `IntakeConfirmed`.
- N+1 — `07-banco-de-dados.md` §4 — consultas agregadas.

## Decisões
1. **UTC explícito** — é o fuso do servidor em produção, e uma data sem hora continua no mesmo dia.
2. **Parâmetros tolerantes** — `year` e `month` inválidos caem no padrão, como no legado. Anos fora de 1970–9999 também.
3. **Desempate por nome da categoria** quando os totais são iguais.
4. **Dicas sem compras recentes** — a consulta das dicas busca só os totais de que precisa.
5. **Views fora do Prisma Client**, porque o suporte a views do Prisma é experimental e as consultas são SQL.

## Riscos
- Divergência de cálculo em relação ao legado — os cenários dos testes legados são portados.
- Mudar colunas de `purchases` exige recriar as views — registrado na documentação do banco.
