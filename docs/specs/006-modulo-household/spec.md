# 006 — Módulo de casa e escopo de acesso

**Status:** em execução
**Contexto (módulo):** casa
**Etapa:** [3](../../05-roadmap.md#etapa-3--módulos-em-camadas-conta-casa-catálogo)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0018](../../adr/0018-email-adiado-ate-dominio-proprio.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md), [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md)

## Problema
A conta familiar e a regra que separa os dados de cada casa vivem no legado. Os próximos módulos precisam dessa regra pronta e reutilizável, e a exclusão de conta, que ficou pendente na [spec 005](../005-modulo-account/spec.md), depende dela.

## Objetivo
O módulo `household` cuida da casa, dos membros e dos convites. O `HouseholdScope` passa a ser o único jeito de os módulos novos saberem quais dados uma pessoa pode acessar. A exclusão de conta também sai do legado.

## Requisitos funcionais
- **RF-01** — Uma pessoa pode criar uma casa e se torna dona dela.
- **RF-02** — O sistema informa a casa atual da pessoa e o vínculo dela.
- **RF-03** — O dono pode renomear a casa.
- **RF-04** — Qualquer membro pode listar os membros da casa.
- **RF-05** — O dono pode convidar alguém por e-mail e recebe o link do convite para compartilhar.
- **RF-06** — O dono pode listar os convites pendentes e cancelar um convite.
- **RF-07** — A pessoa convidada pode aceitar o convite pelo token do link.
- **RF-08** — O dono pode remover um membro.
- **RF-09** — Um membro pode sair da casa. Se o dono estiver sozinho, sair encerra a casa.
- **RF-10** — O `HouseholdScope` informa o escopo ativo (individual ou casa), os participantes desse escopo e o filtro de acesso aos dados, para uso de qualquer módulo.
- **RF-11** — A exclusão de conta passa a ser atendida pelo módulo `account`, encerrando antes o vínculo com a casa.
- **RF-12** — Toda rota migrada tem contratos, aparece no OpenAPI e sai do legado.

## Regras de negócio
- **RN-01** — Rotas, campos, status e mensagens de erro de negócio são os mesmos do legado, salvo as diferenças registradas no design.
- **RN-02** — Cada pessoa participa de no máximo uma casa.
- **RN-03** — Ao criar a casa, os produtos não excluídos e as listas individuais do dono passam a ser da casa, na mesma operação. Os dados individuais de quem aceita um convite continuam individuais.
- **RN-04** — Quem não é membro não acessa a casa. Renomear, convidar, ver e cancelar convites e remover membros são ações exclusivas do dono.
- **RN-05** — O convite vale 7 dias, serve uma vez e só pode ser aceito pela conta com o e-mail convidado. Não se convida a si mesmo, quem já é membro ou quem tem convite pendente. Um convite vencido é substituído.
- **RN-06** — O dono não pode ser removido nem sair enquanto houver outros membros.
- **RN-07** — Sair ou ser removido mantém os dados na casa. Encerrar a casa devolve cada produto e lista a quem o criou.
- **RN-08** — No escopo individual valem os registros da pessoa sem casa; no escopo de casa, os registros da casa.
- **RN-09** — O dono de uma casa com outros membros não pode excluir a conta.
- **RN-10** — Excluir a conta anonimiza os dados pessoais do perfil e apaga credenciais, vínculos sociais, tokens de redefinição e inscrições de push (regra de produto 7).

## Requisitos não funcionais
- **RNF-01** — O token do convite tem 256 bits aleatórios; o banco guarda só o hash SHA-256, e o token aparece na resposta apenas na criação.
- **RNF-02** — Token, link e e-mail do convite não aparecem nos logs do Nest.
- **RNF-03** — Operações simultâneas não colocam uma pessoa em duas casas nem aceitam o mesmo convite duas vezes.
- **RNF-04** — Listar membros faz um número fixo de consultas, qualquer que seja o tamanho da casa.
- **RNF-05** — O escopo é resolvido no máximo uma vez por requisição.

## Critérios de aceite
- **CA-01** (RF-01, RN-03) — **Dado** uma pessoa com produtos e uma lista **quando** cria uma casa **então** recebe `201`, vira dona e esses dados passam a pertencer à casa. Se a transferência falhar, a casa não é criada.
- **CA-02** (RF-01, RN-02, RNF-03) — **Dado** dois pedidos simultâneos de criação pela mesma pessoa **quando** chegam **então** um recebe `201` e o outro `409`.
- **CA-03** (RF-02) — **Dado** uma pessoa sem casa **quando** consulta a própria casa **então** recebe `{ household: null, membership: null }`. Com casa, recebe a casa e o vínculo.
- **CA-04** (RF-03, RN-04) — **Dado** uma casa **quando** o dono a renomeia **então** o nome muda. Um membro comum ou alguém de fora recebe `403`.
- **CA-05** (RF-04, RNF-04) — **Dado** uma casa com vários membros **quando** um deles lista os membros **então** o dono vem primeiro, seguido dos demais por ordem de entrada, com nome, e-mail e avatar.
- **CA-06** (RF-05, RN-05, RNF-01) — **Dado** o dono **quando** convida um e-mail **então** recebe `201` com o convite, o token e o link `/conta-familiar/convite`. Repetir o convite resulta em `409`; convidar a si mesmo, em `422`.
- **CA-07** (RF-06, RN-04) — **Dado** convites pendentes, vencidos e cancelados **quando** o dono lista **então** vê só os pendentes. Cancelar um deles funciona; cancelar de novo resulta em `409`; um convite de outra casa, em `404`.
- **CA-08** (RF-07, RN-05) — **Dado** um convite válido **quando** a pessoa convidada aceita **então** entra como membro. Outra conta recebe `403`; convite vencido ou cancelado, `410`; já aceito, `409`; desconhecido, `404`.
- **CA-09** (RF-07, RN-02, RNF-03) — **Dado** dois convites de casas diferentes para a mesma pessoa **quando** ela aceita os dois ao mesmo tempo **então** entra em apenas uma casa.
- **CA-10** (RF-08, RN-06, RN-07) — **Dado** o dono **quando** remove um membro **então** ele perde o acesso e os dados ficam na casa. Tentar remover a si mesmo resulta em `422`.
- **CA-11** (RF-09, RN-06, RN-07) — **Dado** um membro **quando** sai **então** recebe `dissolved: false`. O dono com membros recebe `422`; sozinho, recebe `dissolved: true` e os produtos voltam a ser individuais.
- **CA-12** (RF-10, RN-08, RNF-05) — **Dado** uma pessoa individual e outra numa casa **quando** um módulo pede o escopo **então** o filtro devolvido seleciona exatamente os mesmos registros que o `resolveScope` do legado.
- **CA-13** (RF-11, RN-09) — **Dado** um dono com outros membros **quando** tenta excluir a conta **então** recebe `409` e nada muda.
- **CA-14** (RF-11, RN-10) — **Dado** um membro **quando** exclui a conta **então** recebe `{ deleted: true }`, sai da casa, os dados pessoais do perfil são apagados e os produtos que criou continuam na casa.
- **CA-15** (RF-12, RN-01) — **Dado** cada rota migrada **quando** é chamada no processo único **então** o log indica `upstream: nest`, a resposta obedece ao contrato e a rota não existe mais no legado.
- **CA-16** (RNF-02) — **Dado** a criação e o aceite de um convite **quando** inspeciono os logs **então** token, link e e-mail não aparecem.
- **CA-17** (RN-01) — **Dado** o web legado sem alterações e duas contas **quando** crio a casa, convido, aceito, confiro o estoque compartilhado e removo o membro **então** tudo funciona como antes.

## Fora de escopo
- Transferir a posse da casa, participar de várias casas ou levar os dados de quem é convidado — não existem hoje.
- Entrega do convite por e-mail — [ADR-0018](../../adr/0018-email-adiado-ate-dominio-proprio.md). O link copiável continua sendo o caminho.
- Trocar o `resolveScope` usado pelas rotas que seguem no legado — some junto com elas.
- Apagar fisicamente o histórico de uso de uma conta excluída — ver decisão no design.

## Perguntas em aberto
- —
