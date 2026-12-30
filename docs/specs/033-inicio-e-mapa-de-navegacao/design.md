# 033 — Design: Início e mapa de navegação

## Estilo arquitetural
**Escolha:** composição no cliente. O painel continua lendo `GET` do dashboard; não há escrita nova.
**Por quê:** o problema é de mapa de telas e hierarquia do início.
**Por que não um BFF ou agregação nova:** o payload atual já traz estatísticas, críticos e alertas.

## Modelo de domínio
Sem mudança. “Comprar” é só o nome de interface do fluxo de entrada (`intake`).

## Contratos da API
Nenhuma rota nova. O início continua em `GET /api/dashboard`.

## Banco
Nenhuma migration.

## Observabilidade
- Sem métrica nova. A origem da entrada (QR, foto, texto, manual) já é medida.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | mapa de navegação; redirecionamentos `/entrada` e `/baixa`; destino de alertas |
| browser | CA-01 a CA-08 |

## Conceitos aplicados
- Qualidade automatizada — `04-arquitetura.md` §8 — o mapa e os redirecionamentos têm teste.

## Decisões
1. **Rótulos de interface** — “Comprar” no lugar de “Entrada”; “Estoque” no lugar de “Produtos”; “Usei” no hub do produto. O código continua `intake`, `stock-out`, `product`.
2. **`/entrada` e `/baixa` permanecem como redirecionamento**, com querystring preservada (`?mode=qr`, `?baixa=1`).
3. **Início** — primeiro bloco: ação Comprar (QR/foto). Segundo: acabando/zerado, cada item abre o produto. Terceiro: alertas. Quarto: gasto do mês. O cartão do assistente desce ou vai para Mais no toque, para não competir com a compra.
4. **Scanner do painel desktop** — deixa de existir desligado; a ação passa a ser Comprar, habilitada.
5. **Baixa de vários itens** — destino secundário (Mais no toque; Estoque e sidebar no desktop), porque o dia a dia da baixa passa a ser o produto.

## Riscos
- Links salvos e testes e2e apontam para `/entrada` — o redirecionamento precisa manter o modo (`qr`, `photo`, `text`, `manual`).
- Sem conexão, esconder Comprar sem explicar parece defeito — o aviso do RN-02 é obrigatório.
