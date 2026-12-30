# 034 — Design: Hub do produto

## Estilo arquitetural
**Escolha:** a página do catálogo dispara casos de uso já existentes de `inventory` (rascunho de baixa e de entrada). Sem módulo novo.
**Por quê:** o saldo só muda por rascunho confirmado; a UI só orquestra.
**Por que não gravar quantidade direto no produto:** quebraria o [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md).

## Modelo de domínio
- Produto continua no catálogo; saldo e razão no estoque.
- Usei / Acabou → rascunho de `stock-out`.
- Comprei mais → rascunho de `intake` com o produto já casado.

## Contratos da API
Rotas atuais de produto, rascunho de baixa e rascunho de entrada. Sem rota nova prevista.

| Método | Rota | Uso no hub |
|--------|------|------------|
| GET | `/api/products/{id}` | carregar o hub |
| POST | `/api/stock-outs` (e preview/confirm já existentes) | Usei e Acabou |
| POST | `/api/intakes` (criação/manual já existente) | Comprei mais |

Se a criação manual de intake hoje não aceitar um produto já existente com quantidade, a execução registra a lacuna e pede ajuste de contrato antes de inventar campo na UI.

## Banco
Nenhuma migration prevista.

## Observabilidade
- Sem métrica nova.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | montagem dos rascunhos a partir de Usei, Acabou e Comprei mais |
| browser | CA-01 a CA-08; offline com rede desligada no DevTools |

## Conceitos aplicados
- Idempotência — `06-api-rest.md` §3 — a confirmação do preview continua com `Idempotency-Key`.
- Cache HTTP / offline — `06-api-rest.md` §9 — consulta do produto em cache; baixa na fila.

## Decisões
1. **Comprei mais** pede quantidade (e preço, se a pessoa quiser) numa folha, gera rascunho e abre o preview. Não abre a leitura da nota: repor um item conhecido é outro momento.
2. **Atalhos atuais** do detalhe (`ConsumeProductDialog`, marcar falta) são reapresentados como Usei e Acabou, sem mudar a regra.
3. **Lista** — cartão com nome, quantidade e estado; o mínimo fica secundário.

## Riscos
- Contrato de intake manual pode exigir nome em vez de id — conferir `packages/contracts` na execução.
- Comprei mais offline: recusar com mensagem clara, sem fila de entrada (a fila offline hoje é só de baixa).
