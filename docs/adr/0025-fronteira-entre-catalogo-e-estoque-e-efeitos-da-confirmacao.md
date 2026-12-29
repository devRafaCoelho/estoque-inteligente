# ADR-0025 — Dividir a tabela `products` por colunas entre catálogo e estoque e manter os efeitos da confirmação por portas até o outbox

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [008](../specs/008-dominio-inventory/spec.md)

## Contexto
Na Etapa 4, o módulo `inventory` assume o saldo, o razão de movimentações e a estimativa de consumo. Esses dados moram na tabela `products`, que também guarda o cadastro mantido por `catalog`. Lista, financeiro, painel, alertas e assistente continuam no legado e leem essa mesma tabela até as Etapas 5 e 6.

Confirmar uma entrada também atravessa contextos: cria produtos que ainda não existem, atualiza unidade, categoria e preço dos existentes e registra o gasto no financeiro. A resposta de `POST /api/intakes/:id/confirm` devolve o gasto criado, e o web legado usa esse campo. Hoje a confirmação não altera a lista de compras; o único outro efeito é reavaliar os alertas depois do commit.

O [ADR-0010](./0010-eventos-de-dominio-com-outbox.md) manda os efeitos de `IntakeConfirmed` e `StockOutConfirmed` pelo outbox, que só chega na Etapa 5. O [ADR-0022](./0022-efeitos-entre-contextos-antes-do-outbox.md) deixou esses dois eventos de fora e prevê revisitar a decisão se a lista de operações atômicas crescer.

## Decisão
Este ADR complementa o ADR-0010 e o ADR-0022.

1. **Uma tabela, dois donos por coluna.** `inventory` grava `quantity`, `last_purchased_at`, `last_consumed_at`, `avg_weekly_usage` e `consumption_cycle_days`. `catalog` grava as demais colunas e pode ler as de estoque. Toda escrita de `inventory` filtra pelo `HouseholdScope` e ignora produtos excluídos.
2. **Cadastro na mesma transação da confirmação.** Localizar ou criar o produto e atualizar unidade, categoria e preço passam pelo serviço público de `catalog`, dentro da transação da confirmação. Um produto criado sem o saldo correspondente, ou o contrário, não faz sentido. Essa regra continua valendo depois do outbox.
3. **Ordem fixa de locks.** Quem confirma trava primeiro o rascunho, depois o lock de nomes do catálogo (só na entrada) e por fim as linhas dos produtos, em ordem crescente de id.
4. **Gasto transitório na mesma transação.** Até a Etapa 5, o gasto é gravado por uma porta declarada em `inventory` e implementada em `legacy-bridge/compat/`, na transação da confirmação. Assim a resposta mantém o campo `purchase` e nenhum gasto se perde.
5. **Alertas depois do commit.** A reavaliação dos alertas usa a implementação transitória que já existe, e uma falha só gera log.
6. **Eventos prontos, publicação adiada.** Os agregados produzem `IntakeConfirmed` e `StockOutConfirmed`. Na Etapa 5, o outbox passa a gravá-los e substitui os itens 4 e 5. A spec da Etapa 5 decide o que acontece com o campo `purchase` da resposta.
7. **Chamadas do legado para o Nest.** Enquanto o assistente estiver no legado, as propostas de entrada e de baixa criam rascunhos pelo serviço público de `inventory`. `legacy-bridge/` registra essa função em `legacy/api/src/embedded.js` na subida. A ponte só cria rascunhos e sai na Etapa 6.

## Alternativas consideradas
- **Separar o saldo numa tabela própria agora** — fronteira mais limpa, mas obrigaria a manter `products.quantity` sincronizada para todo o legado que a lê.
- **Toda escrita de saldo pelo serviço do catálogo** — devolve ao catálogo a responsabilidade que o [ADR-0023](./0023-saldo-no-cadastro-de-produto-durante-a-migracao.md) atribuiu a `inventory`.
- **`inventory` gravar também unidade, categoria e novos produtos** — contorna a regra de nome único e o lock do catálogo.
- **Antecipar o outbox para a Etapa 4** — aumenta a etapa e muda o contrato da resposta antes de o financeiro ser migrado.
- **Deixar a confirmação no legado até a Etapa 5** — adia a correção do lost update e a idempotência.
- **Manter no legado a criação de rascunhos do assistente** — duas implementações do mesmo fluxo, e o `INSERT` legado impediria remover `media_url`.

## Consequências
- Positivas: o legado continua lendo o saldo sem adaptação; cada coluna tem um único dono; a confirmação é migrada sem perder o gasto nem mudar o contrato.
- Negativas / custos aceitos: a divisão por colunas depende de disciplina e revisão; existe mais uma operação atômica entre módulos; a gravação do gasto é reescrita temporariamente; surge uma chamada no sentido legado → Nest.
- O que faria revisitar a decisão: o fim do legado na Etapa 6, quando separar o saldo numa tabela própria fica barato, ou a necessidade de outro módulo gravar colunas de estoque.
