# 039 — Cadastro convidativo e páginas de status

**Status:** concluída
**Contexto (módulo):** conta | plataforma
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0006](../../adr/0006-web-react-vite-typescript-sem-next.md), [ADR-0039](../../adr/0039-tema-escuro-tipografia-e-fundo-verde.md)

## Problema
O cadastro ainda abre com o título funcional “Crie sua conta”, enquanto o login já convida. Endereço desconhecido redireciona para o início, sem explicar o que aconteceu. Quando uma tela quebra, o aviso “Algo deu errado” aparece num bloco solto, fora do visual do app.

## Objetivo
Abrir o cadastro e sentir o mesmo convite do login. Encontrar um endereço inexistente ou uma falha de tela e ver uma página com a cara do app, com saída clara.

## Requisitos funcionais
- **RF-01** — O cadastro mostra um título convidativo sobre o estoque da casa, no lugar de “Crie sua conta”, e um texto de apoio logo abaixo.
- **RF-02** — O cadastro continua mostrando os botões da Apple e do Google no primeiro passo, com o mesmo comportamento do login.
- **RF-03** — Um endereço que não corresponde a nenhuma rota do web mostra a página “não encontrada”, sem redirecionar para o início.
- **RF-04** — Quando uma tela falha ao renderizar, o app mostra a página “Algo deu errado”, com ação para recarregar.

## Regras de negócio
- **RN-01** — O fluxo de cadastro (passos, e-mail/senha, Google e Apple) permanece o mesmo.
- **RN-02** — O botão Apple no cadastro continua visível sem Client ID e, nesse caso, não chama a API.
- **RN-03** — Na página “não encontrada”, quem está autenticado volta ao início; quem não está vai ao login.
- **RN-04** — A lista compartilhada com token inválido continua com a mensagem atual dessa tela; ela não vira a página 404 de rota.

## Requisitos não funcionais
- **RNF-01** — Cadastro, 404 e “Algo deu errado” usam o tema escuro, Comic Neue no título, Nunito no apoio, fundo em degradê verde e logo da marca.
- **RNF-02** — Com `prefers-reduced-motion`, o cadastro e as páginas de status aparecem sem deslocamento nem fade.
- **RNF-03** — Não entra biblioteca nova de UI nem de animação.
- **RNF-04** — A falha de renderização continua sendo reportada ao monitoramento já existente.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** o cadastro aberto **quando** leio o cabeçalho **então** não vejo “Crie sua conta” como título principal e vejo o título convidativo e o texto de apoio.
- **CA-02** (RF-02, RN-01, RN-02) — **Dado** o cadastro no primeiro passo **quando** olho os botões sociais **então** Apple e Google continuam visíveis; sem `VITE_APPLE_CLIENT_ID`, o toque na Apple não chama a API.
- **CA-03** (RN-01) — **Dado** o cadastro **quando** preencho os três passos com dados válidos **então** o envio continua criando a conta e levando à área autenticada.
- **CA-04** (RF-03, RN-03) — **Dado** uma sessão autenticada **quando** abro um endereço inexistente **então** vejo a página “não encontrada” e o botão leva ao início.
- **CA-05** (RF-03, RN-03) — **Dado** nenhuma sessão **quando** abro um endereço inexistente **então** vejo a página “não encontrada” e o botão leva ao login.
- **CA-06** (RF-04, RNF-04) — **Dado** uma falha de renderização **quando** o limite de erro captura **então** vejo “Algo deu errado”, o botão Recarregar e o erro continua sendo reportado.
- **CA-07** (RNF-01) — **Dado** o cadastro, o 404 ou a página de erro **quando** inspeciono o fundo e a tipografia **então** o fundo é o degradê verde, o título usa Comic Neue e o apoio usa Nunito.
- **CA-08** (RNF-02) — **Dado** `prefers-reduced-motion: reduce` **quando** o cadastro ou uma página de status abre **então** o conteúdo já está visível, sem animação de deslocamento.
- **CA-09** (RNF-03) — **Dado** o `package.json` do web **quando** o inspeciono **então** não há dependência nova de UI nem de animação.
- **CA-10** (RN-04) — **Dado** um link de lista compartilhada inválido **quando** a tela carrega **então** a mensagem de link inválido permanece na própria página da lista.

## Fora de escopo
- Mudar o texto de “esqueci a senha” ou de “nova senha”.
- Página própria para produto, rascunho ou recurso da API que responde `404` dentro de uma rota válida.
- Ligar o login da Apple de verdade.
- Tela de boas-vindas separada.
- iOS.

## Perguntas em aberto
- —
