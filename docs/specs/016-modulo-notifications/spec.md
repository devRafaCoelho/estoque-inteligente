# 016 — Módulo de notificações

**Status:** concluída
**Contexto (módulo):** notificações
**Etapa:** [6](../../05-roadmap.md#etapa-6--notificações-e-assistente-desligar-o-legado)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0018](../../adr/0018-email-adiado-ate-dominio-proprio.md), [ADR-0022](../../adr/0022-efeitos-entre-contextos-antes-do-outbox.md), [ADR-0028](../../adr/0028-entrega-do-outbox-e-campo-purchase.md), [ADR-0030](../../adr/0030-gatilhos-e-agendamento-dos-alertas.md)

## Problema
Os alertas ainda nascem no legado, com regras, SQL e envio de push misturados. Lembretes que dependem do tempo só aparecem quando alguém abre o app, o digest depende de um script manual e duas avaliações simultâneas podem duplicar um alerta.

## Objetivo
As notificações passam para a API nova sem mudar o uso no web, e alertas e digest também funcionam por agendamento.

## Requisitos funcionais
- **RF-01** — O sistema lista as notificações da pessoa, conta as não lidas e marca uma ou todas como lidas.
- **RF-02** — O sistema gera alertas de estoque baixo, estoque zerado e recompra.
- **RF-03** — O sistema gera lembretes de baixa esquecida, por padrão de consumo ou por ausência geral de baixas.
- **RF-04** — A pessoa registra e remove inscrições de Web Push e recebe os novos alertas por push.
- **RF-05** — O sistema prepara um digest por e-mail com os alertas novos.
- **RF-06** — Entradas, baixas e mudanças do catálogo reavaliam os alertas pelo outbox; abrir o painel ou as notificações também reavalia.
- **RF-07** — O monitor e o digest são executados para todas as contas por jobs internos, disparados por agendamento.
- **RF-08** — `notifications` substitui as implementações transitórias usadas por `account` e `dashboard`, e as rotas saem do legado.

## Regras de negócio
- **RN-01** — Rotas e campos são os do legado. Cada pessoa só acessa as próprias notificações e inscrições; o estoque avaliado é o do escopo.
- **RN-02** — O mesmo alerta de um produto não se repete em 72 horas, lido ou não. Cada tipo respeita a preferência da pessoa.
- **RN-03** — Só há um lembrete de baixa por janela configurada (1 a 30 dias). O lembrete por padrão de consumo tem prioridade sobre o geral.
- **RN-04** — O push exige inscrição, preferência do tipo ligada e horário fora do silêncio. Inscrições expiradas são removidas.
- **RN-05** — O digest exige a preferência ligada, horário fora do silêncio e alertas não lidos posteriores ao último digest, no máximo 20.
- **RN-06** — Sem provedor de e-mail, o digest gera apenas uma prévia.
- **RN-07** — Contas excluídas não recebem alertas nem digest, e suas inscrições e notificações são apagadas.

## Requisitos não funcionais
- **RNF-01** — Avaliações simultâneas da mesma pessoa não duplicam alertas, e digests simultâneos não duplicam o envio.
- **RNF-02** — O número de comandos SQL de uma avaliação não cresce com o número de produtos.
- **RNF-03** — Jobs internos recusam chamadas sem credencial válida e não aparecem no OpenAPI.
- **RNF-04** — Inscrições de push só aceitam endereços HTTPS públicos. Logs não trazem endereço de push, e-mail nem conteúdo de alerta.

## Critérios de aceite
- **CA-01** (RF-01, RN-01) — **Dado** notificações minhas e de outra pessoa **quando** listo, filtro não lidas e pagino **então** vejo só as minhas, da mais recente para a mais antiga.
- **CA-02** (RF-01, RN-01) — **Dado** duas notificações não lidas **quando** marco uma e depois todas **então** a contagem cai. Marcar a de outra pessoa resulta em `404`.
- **CA-03** (RF-02, RN-02) — **Dado** produtos baixo, zerado e com recompra vencida **quando** o monitor roda duas vezes **então** há um alerta de cada. Tipos desligados não geram alerta.
- **CA-04** (RF-03, RN-03) — **Dado** um produto além do ciclo usual **quando** o monitor roda **então** surge um lembrete com a quantidade sugerida. Sem padrão e sem baixas na janela, surge o lembrete geral.
- **CA-05** (RF-04, RN-01) — **Dado** uma inscrição **quando** registro e removo **então** a configuração de push reflete o estado.
- **CA-06** (RF-04, RN-04) — **Dado** push ativo **quando** um alerta nasce **então** o push é enviado. No horário silencioso nada é enviado, e uma inscrição expirada é apagada.
- **CA-07** (RF-05, RN-05, RN-06) — **Dado** digest ligado e alertas novos **quando** o digest roda duas vezes **então** sai uma única mensagem, em modo de prévia.
- **CA-08** (RF-06) — **Dado** uma baixa ou um lote de produtos **quando** o evento é entregue **então** os alertas dos membros da casa existem.
- **CA-09** (RF-06) — **Dado** um produto zerado sem alerta **quando** abro o painel ou as notificações **então** o alerta aparece, e uma falha do monitor não impede a resposta.
- **CA-10** (RF-07, RNF-03) — **Dado** os jobs internos **quando** chamados sem credencial **então** são recusados; com credencial, processam todas as contas ativas.
- **CA-11** (RF-07) — **Dado** o workflow de agendamento **quando** executado **então** chama o monitor e o digest.
- **CA-12** (RNF-01, RNF-02) — **Dado** avaliações paralelas **quando** terminam **então** não há duplicatas, e o número de comandos é constante.
- **CA-13** (RNF-04) — **Dado** um endereço de push HTTP ou interno **quando** registro **então** recebo `422`.
- **CA-14** (RF-08, RN-07) — **Dado** uma conta com inscrição **quando** é excluída **então** inscrições e notificações somem. As rotas obedecem ao contrato e não existem no legado.
- **CA-15** (RN-01) — **Dado** o web legado sem alterações **quando** abro os alertas **então** consigo vê-los e marcá-los como lidos.

## Fora de escopo
- Envio real de e-mail — depende de domínio próprio (ADR-0018).
- Push nativo — Etapa 10.
- Fila por usuário para o digest — Etapa 9.
- Novos tipos de alerta — a migração preserva o comportamento.

## Perguntas em aberto
- —
