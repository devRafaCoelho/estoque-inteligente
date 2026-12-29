# ADR-0022 — Efeitos entre contextos antes do outbox passam por interfaces estreitas e, quando precisam ser atômicos, pela mesma transação

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [005](../specs/005-modulo-account/spec.md)

## Contexto
A partir da Etapa 3, os módulos `account`, `household` e `catalog` são migrados antes de `inventory`, `shopping` e `notifications`. Várias rotas desses módulos dependem de dados de outros contextos:

- ler as preferências consulta `push_subscriptions`;
- excluir a conta encerra o vínculo com a casa;
- criar a casa transfere para ela os produtos e as listas individuais do dono;
- criar, detalhar e excluir um produto grava ou lê movimentações, limpa itens da lista e aciona o monitor de estoque.

O [ADR-0010](./0010-eventos-de-dominio-com-outbox.md) define eventos com outbox para efeitos colaterais, mas o outbox só chega na Etapa 5. Além disso, alguns desses efeitos não toleram consistência eventual: logo depois de criar a casa, o web recarrega o estoque e espera encontrá-lo lá. O [ADR-0002](./0002-reestruturacao-incremental-strangler-fig.md) exige manter o comportamento do legado.

## Decisão
Este ADR complementa o ADR-0010. Os efeitos de `IntakeConfirmed` e `StockOutConfirmed` continuam indo pelo outbox.

1. **Adiar quando for barato.** Se o contexto de destino for migrado na mesma etapa, a rota dependente continua no legado até lá.
2. **Interface estreita no módulo chamador.** O módulo que precisa do efeito declara uma interface com só a operação necessária. Ele não acessa a tabela do outro contexto no próprio repositório.
3. **Mesma transação quando o resultado precisa ser imediato.** Criar a casa e transferir os dados, excluir a conta e sair da casa, criar o produto e registrar o saldo inicial, excluir o produto e limpar a lista acontecem numa única transação. Um contexto de transação em `shared/database` propaga a transação corrente, sem expor tipos do Prisma entre módulos. Essa regra continua valendo depois que o outbox existir.
4. **Efeito dispensável depois do commit.** Acionar o monitor de estoque acontece após a transação, e uma falha só gera log. Quando o outbox existir, esse tipo de efeito migra para ele.
5. **Implementação transitória.** Enquanto o contexto de destino estiver no legado, a implementação fica em `apps/api/src/legacy-bridge/compat/` e é ligada à interface na composição da aplicação (`AppModule`). Operações atômicas e leituras usam o Prisma na transação corrente, porque o pool `pg` do legado não participa dela. Efeitos pós-commit chamam o serviço legado por `legacy/api/src/embedded.js`.
6. **Substituição.** A spec que migra o contexto de destino troca a implementação transitória pelo serviço público do módulo novo e remove a antiga. O que sobrar sai junto com o legado na Etapa 6.

## Alternativas consideradas
- **Deixar no legado toda rota com dependência externa** — esvazia a Etapa 3 e adia o cadastro de produtos e a criação da casa até a Etapa 6.
- **Antecipar o outbox para a Etapa 3** — muda a ordem do roadmap e ainda não resolve os efeitos que precisam ser atômicos.
- **Acessar as tabelas alheias direto no repositório do módulo** — mais simples agora, mas espalha o acoplamento e dificulta encontrá-lo depois.
- **Triggers no banco** — escondem regras de negócio e contrariam a preferência do ADR-0010.
- **Event emitter em memória para tudo** — perde efeitos numa queda e não garante atomicidade.

## Consequências
- Positivas: os módulos da Etapa 3 podem ser migrados por inteiro; o comportamento do legado é preservado; todo acoplamento transitório fica num lugar conhecido.
- Negativas / custos aceitos: algum SQL de outros contextos é reescrito temporariamente; transações atravessam fronteiras de módulo em casos listados; cada spec seguinte precisa lembrar de substituir as implementações transitórias.
- O que faria revisitar a decisão: a lista de operações atômicas entre módulos crescer além dos casos citados, ou um módulo precisar de banco próprio.
