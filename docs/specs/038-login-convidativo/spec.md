# 038 — Login convidativo

**Status:** concluída
**Contexto (módulo):** conta
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md)

## Problema
A tela de login abre com o título funcional “Acesse sua conta” e, no toque, com o logo alinhado à esquerda. Falta o convite da referência: marca no centro, frase que fala do estoque da casa e entrada suave do conteúdo.

## Objetivo
Abrir o login e sentir um convite: logo no centro, mensagem sobre o estoque da casa e o conteúdo aparecendo com uma animação curta.

## Requisitos funcionais
- **RF-01** — O login mostra um título convidativo sobre o estoque da casa, no lugar de “Acesse sua conta”, e um texto de apoio logo abaixo.
- **RF-02** — No toque, o logo das telas de autenticação (login, cadastro, esqueci a senha e nova senha) fica centralizado.
- **RF-03** — No login, logo, título, texto de apoio e formulário entram com fade e leve subida, em sequência curta.

## Regras de negócio
- **RN-01** — O fluxo de login (e-mail/senha, Google e Apple) permanece o mesmo.

## Requisitos não funcionais
- **RNF-01** — Com `prefers-reduced-motion`, o login aparece sem deslocamento nem fade.
- **RNF-02** — A animação usa CSS e o MUI já presentes; não entra biblioteca nova.
- **RNF-03** — A entrada completa do conteúdo do login dura no máximo 1 s.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** o login aberto **quando** leio o cabeçalho **então** não vejo “Acesse sua conta” e vejo o título convidativo e o texto de apoio.
- **CA-02** (RF-02) — **Dado** o login numa viewport de 390 px **quando** meço o logo **então** o centro dele coincide com o centro da tela, com folga de até 8 px.
- **CA-03** (RF-03, RNF-03) — **Dado** o login sem redução de movimento **quando** a tela abre **então** o conteúdo entra com fade e subida, e a animação termina em até 1 s.
- **CA-04** (RNF-01) — **Dado** `prefers-reduced-motion: reduce` **quando** o login abre **então** o conteúdo já está visível, sem animação de deslocamento.
- **CA-05** (RN-01) — **Dado** o login **quando** preencho e-mail e senha válidos **então** o envio continua levando à área autenticada.
- **CA-06** (RNF-02) — **Dado** o `package.json` do web **quando** o inspeciono **então** não há dependência nova de animação.

## Fora de escopo
- Tela de boas-vindas separada, como a do Pet Sampas — o login continua sendo a primeira tela.
- Copiar a órbita animada de cuidados ou a marca do Pet Sampas.
- Mudar o texto do cadastro, do reset ou do “esqueci a senha”, salvo o alinhamento do logo.
- iOS.

## Perguntas em aberto
- —
