# ADR-0030 — Gerar alertas por evento, por agendamento e na leitura, com jobs internos autenticados

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [016](../specs/016-modulo-notifications/spec.md)

## Contexto
A Etapa 6 migra o monitor de estoque e cria um agendador. Três decisões anteriores deixaram pontos para este momento:

- O [ADR-0022](./0022-efeitos-entre-contextos-antes-do-outbox.md) prevê levar ao outbox a reavaliação de alertas disparada por `catalog`.
- O [ADR-0028](./0028-entrega-do-outbox-e-campo-purchase.md) entrega eventos sob demanda e cita o agendador como forma de retomá-los com a API dormindo.
- O [ADR-0029](./0029-consultas-de-leitura-entre-contextos.md) pede que esta etapa decida se o agendador substitui a reavaliação feita antes de ler o painel. O legado também reavalia antes de listar e contar notificações.

O agendamento precisa ser espaçado para poupar as horas gratuitas do Render e do Neon. O cron do GitHub Actions pode atrasar e é desativado em repositórios públicos após 60 dias sem atividade. Além disso, a criação individual e a edição de produtos nunca dispararam o monitor, e o web legado abre o painel logo depois de uma confirmação, quando o evento ainda pode estar pendente.

## Decisão
Este ADR complementa o ADR-0022, o ADR-0028 e o ADR-0029 e substitui o item 4 do ADR-0029.

1. **Três gatilhos para o mesmo monitor.**
   - Eventos do outbox geram alertas e push logo após mudanças no estoque.
   - O agendador gera os lembretes que dependem do tempo, mesmo sem ninguém abrir o app.
   - A leitura do painel e das notificações continua reavaliando os alertas da própria pessoa. Uma falha só gera log.
2. **Uma avaliação por vez para cada pessoa.** Um lock consultivo do Postgres, mantido na transação que grava os alertas, impede duplicatas entre gatilhos simultâneos. O push sai depois do commit.
3. **Catálogo pelo outbox.** `catalog` publica `CatalogChanged` ao excluir um produto, na mesma transação, e depois de criar um lote. Como cada item do lote tem a própria transação, esse evento é gravado uma única vez ao final, e uma falha ao gravá-lo só gera log.
4. **Toda a casa é avisada.** O consumidor `notifications.refresh-alerts` mantém o nome e avalia todos os membros do escopo atual.
5. **Jobs internos.** `POST /internal/jobs/*` fica fora do OpenAPI. Aceita, em `Authorization: Bearer`, o segredo `INTERNAL_JOBS_SECRET` (mínimo de 32 caracteres, comparado em tempo constante) ou um token OIDC do GitHub Actions. O token OIDC só vale para o repositório configurado, identificado pelo id numérico, e para o workflow de jobs na `main`. Sem nenhum dos dois configurado, os jobs ficam desligados.
6. **Agendamento espaçado.** Um workflow do GitHub Actions roda duas vezes por dia, chama o monitor e depois o digest. O job do monitor também entrega eventos pendentes do outbox. Na Etapa 9, a AWS assume o agendamento usando o segredo.
7. **Digest reservado antes do envio.** A data do último digest é atualizada de forma condicional antes do envio e restaurada se ele falhar. Enquanto o e-mail for só prévia ([ADR-0018](./0018-email-adiado-ate-dominio-proprio.md)), a prévia conta como processada.

## Alternativas consideradas
- **Remover a reavaliação na leitura** — deixa o painel só com leitura, mas atrasa alertas de produtos editados, de confirmações recém-feitas e de lembretes por tempo, e torna o uso diário dependente do cron.
- **Manter a chamada direta de `catalog`** — contraria o ADR-0022 e mantém `catalog` dependente de `notifications`.
- **Só o segredo compartilhado** — mais simples, mas o agendamento em produção ficaria parado até alguém cadastrar o mesmo segredo no Render e no GitHub.
- **Só OIDC** — não atende a Lambda da Etapa 9 nem chamadas manuais.
- **Agendar dentro da própria API** — o Render Free dorme, e o job não rodaria.
- **Índice único contra duplicatas** — a regra é uma janela móvel de 72 horas, que um índice não expressa.

## Consequências
- Positivas: o uso diário não muda; alertas e push surgem sem abrir o app; avaliações simultâneas não duplicam alertas; o agendamento funciona em produção sem segredo de longa duração no GitHub.
- Negativas / custos aceitos: rotas `GET` ainda podem gravar; cada execução do cron mantém a API acordada por cerca de 15 minutos; há duas formas de autenticar jobs; um push pode se perder se o processo cair logo após o commit, embora o alerta continue no app.
- O que faria revisitar a decisão: a conversão das telas na Etapa 7, que permite separar leitura e reavaliação, ou a troca do agendador na Etapa 9.
