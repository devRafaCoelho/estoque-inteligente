# ADR-0029 — Permitir que consultas dedicadas leiam dados de outros contextos e manter a reavaliação de alertas antes do painel

**Status:** aceita
**Data:** 2026-12-29
**Origem:** specs [013](../specs/013-modulo-finance/spec.md) e [015](../specs/015-dashboard-cqrs/spec.md)

## Contexto
O [ADR-0005](./0005-estilo-arquitetural-por-modulo.md) escolhe CQRS para `dashboard` e para a leitura de `finance`. O painel agrega produtos e notificações, e as dicas financeiras cruzam gastos com o consumo e o preço dos produtos. As regras de arquitetura proíbem importar repositório ou domínio de outro módulo, mas não dizem como uma consulta de leitura obtém esses dados.

Além disso, `GET /api/dashboard/stats` aciona o monitor de estoque antes de responder. Lembretes que dependem do tempo, como recompra e baixa esquecida, nascem nesse momento, porque ainda não existe agendador. O monitor só será migrado na Etapa 6.

## Decisão
Este ADR complementa o ADR-0005 e o [ADR-0022](./0022-efeitos-entre-contextos-antes-do-outbox.md).

1. **Leitura direta só em consultas dedicadas.** As classes de consulta de `dashboard` e do lado de leitura de `finance` podem ler tabelas e views de outros contextos com SQL. Elas nunca gravam e continuam sem importar repositório ou domínio alheio.
2. **Mesmo escopo.** Toda consulta filtra pelo `HouseholdScope` ou, nos dados pessoais, pelo usuário autenticado.
3. **Views para regras compartilhadas.** Agregações e regras de leitura usadas em mais de um lugar ficam em views comuns, criadas por migration e consultadas com `$queryRaw`. Views materializadas só entram se alguma consulta ficar lenta.
4. **Reavaliação antes do painel até a Etapa 6.** O controller do painel chama uma interface estreita, `DashboardAlertsRefresh`, antes de executar a consulta. A implementação transitória fica em `legacy-bridge/compat/`, e uma falha só gera log. A consulta em si não grava. A spec de notificações da Etapa 6 decide se o agendador substitui essa chamada.
5. **Ponte de leitura para o assistente legado.** Até a Etapa 6, o assistente consulta financeiro e lista pelos serviços públicos dos módulos novos, por uma ponte registrada em `legacy/api/src/embedded.js`.

## Alternativas consideradas
- **Compor o painel chamando os serviços de cada módulo** — preserva o isolamento dos dados, mas obriga a carregar todos os produtos para contá-los e exigiria um serviço de notificações que ainda não existe.
- **Tabela de projeção mantida por eventos** — acrescenta consistência eventual e reconstrução sem ganho no volume atual.
- **Parar de reavaliar alertas ao abrir o painel** — os lembretes por tempo deixariam de aparecer até a Etapa 6.
- **Manter cópias legadas dos serviços para o assistente** — duas implementações das mesmas regras.

## Consequências
- Positivas: poucas consultas por tela, sem N+1; o uso diário não muda; uma única implementação de cada regra.
- Negativas / custos aceitos: as consultas dependem do schema de outros contextos, então mudar uma coluna exige revisá-las; a rota do painel ainda provoca escrita até a Etapa 6; surge mais uma ponte legado → Nest.
- O que faria revisitar a decisão: a chegada do agendador na Etapa 6 ou consultas lentas o bastante para justificar materialização.
