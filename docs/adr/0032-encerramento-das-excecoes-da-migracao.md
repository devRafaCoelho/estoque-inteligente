# ADR-0032 — Encerrar as exceções criadas para o web legado, nas mesmas rotas

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [022](../specs/022-fim-das-excecoes-da-migracao/spec.md)

## Contexto
Quatro ADRs abriram exceções temporárias enquanto o web legado existisse: campos `error` e `details` nos erros ([ADR-0020](./0020-erros-rfc-9457-compativeis-com-web-legado.md)), saldo no cadastro de produto ([ADR-0023](./0023-saldo-no-cadastro-de-produto-durante-a-migracao.md)), atalhos de baixa ([ADR-0026](./0026-atalhos-de-baixa-durante-a-migracao.md)) e `Idempotency-Key` opcional ([ADR-0027](./0027-idempotency-key-opcional-durante-a-migracao.md)). Todos previam o fim na Etapa 7. A convenção geral pede `/api/v2` para quebras de contrato, mas o único cliente é o web deste repositório.

## Decisão
Este ADR substitui os ADR-0020, 0023, 0026 e 0027.

1. **Mesmas rotas.** As mudanças valem em `/api`, sem `/api/v2`. O web convertido é publicado antes e funciona com a API antiga e com a nova. A regra de versionar continua valendo para quebras futuras.
2. **Erros.** `error` e `details` saem. Os dados úteis de `details` viram membros de extensão tipados no topo do Problem Details: `code`, `reason`, `stateCode`, `supported`, `consultaUrl`, `fallback` e `limit`. Dados inválidos continuam com `422`, e os demais status herdados permanecem.
3. **Saldo só por rascunho.** As rotas de produto recusam `quantity`. Todo produto nasce com saldo zero. `consume` e `mark-out` deixam de existir.
4. **Cadastro manual.** O web cria os produtos no catálogo, preservando mínimo, recompra e observações, e abre um rascunho de entrada com as quantidades informadas. Como produtos recém-criados estão zerados, o lote deixa de disparar alertas.
5. **Correção de saldo.** Aumentar abre um rascunho de entrada sem preço; diminuir abre um rascunho de baixa. Os atalhos de consumo e "acabou" abrem rascunhos de baixa.
6. **Chave obrigatória.** `confirm` sem `Idempotency-Key` responde `422`. O web mantém a mesma chave enquanto o conteúdo da confirmação não mudar.
7. **Mantidos.** `purchase` continua na resposta, porque informa o gasto previsto ([ADR-0028](./0028-entrega-do-outbox-e-campo-purchase.md)). Eventos antigos com `stockOutId` nulo continuam legíveis. A paginação de `/api/products` segue opcional, pois os seletores precisam do catálogo inteiro. A reavaliação de alertas na leitura continua ([ADR-0030](./0030-gatilhos-e-agendamento-dos-alertas.md)): separá-la acrescentaria uma ida e volta em cada abertura sem ganho para quem usa.

## Alternativas consideradas
- **Criar `/api/v2`** — duplicaria rotas de erro, produto e confirmação para um único cliente que já foi atualizado.
- **Manter as exceções na API** — deixa abertas escritas de saldo sem preview.
- **Levar mínimo, recompra e observações no item da entrada** — evita produtos zerados se o rascunho for cancelado, mas exige mudar o schema e o agregado.
- **Criar um rascunho de ajuste de saldo** — novo agregado para um caso que entrada e baixa já resolvem.
- **Separar a reavaliação de alertas num `POST`** — deixa o `GET` puro, ao custo de mais latência em toda abertura.

## Consequências
- Positivas: a regra de produto vale sem exceções; toda confirmação é idempotente; menos código transitório.
- Negativas / custos aceitos: uma aba antiga do PWA falha até recarregar; cancelar o rascunho do cadastro deixa os produtos zerados; corrigir o saldo gera movimentação de entrada ou baixa; o campo de observação da baixa rápida sai.
- O que faria revisitar a decisão: surgir um cliente independente da API ou correções de saldo distorcerem a estimativa de consumo.
