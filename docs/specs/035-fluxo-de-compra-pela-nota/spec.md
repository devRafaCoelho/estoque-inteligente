# 035 — Fluxo de compra pela nota

**Status:** concluída
**Contexto (módulo):** estoque (entrada)
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0009](../../adr/0009-imagem-do-cupom-nao-e-persistida.md), [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md), [ADR-0038](../../adr/0038-navegacao-centrada-no-produto-e-na-nota.md)

## Problema
A tela de entrada abre no texto. QR, foto e manual disputam o mesmo peso em abas. O cadastro por formulário parece um caminho paralelo. No mercado, o gesto certo é apontar a câmera para o QR da NF-e ou fotografar o cupom.

## Objetivo
Tocar em Comprar e cair na leitura da nota. Foto entra como alternativa imediata. Texto, voz e formulário ficam a um toque, como caminhos secundários. O preview continua obrigatório.

## Requisitos funcionais
- **RF-01** — O fluxo Comprar abre na leitura do QR da NF-e, com ação visível para fotografar o cupom.
- **RF-02** — Foto do cupom e QR geram rascunho e levam ao preview, como hoje.
- **RF-03** — Texto, voz e formulário (produto a produto) ficam numa área secundária “Outras formas”.
- **RF-04** — Falha da SEFAZ ou UF sem leitor oferece a foto, sem perder o contexto da compra.
- **RF-05** — Rascunhos de entrada em aberto aparecem no fluxo Comprar, para continuar ou descartar.
- **RF-06** — Querystring antiga (`?mode=qr|photo|text|manual`) continua abrindo o modo correspondente.
- **RF-07** — O preview da entrada ganha o visual de app; confirmar e cancelar permanecem.

## Regras de negócio
- **RN-01** — Nenhuma origem grava estoque sem preview confirmado.
- **RN-02** — A imagem do cupom é processada em memória e descartada depois do parse.
- **RN-03** — Sem conexão, o fluxo Comprar não inicia parse; a mensagem pede rede.

## Requisitos não funcionais
- **RNF-01** — Cancelar o leitor de QR devolve ao fluxo Comprar, com opção de ler de novo (já combinado no Android).

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** o app autenticado com rede **quando** toco em Comprar **então** a primeira ação é ler o QR, e fotografar o cupom está visível na mesma tela.
- **CA-02** (RF-02, RN-01) — **Dado** um QR ou uma foto válidos **quando** o parse termina **então** abro o preview e o estoque ainda não mudou.
- **CA-03** (RF-03) — **Dado** o fluxo Comprar **quando** abro Outras formas **então** consigo entrada por texto, voz e formulário.
- **CA-04** (RF-04) — **Dado** falha do leitor da UF **quando** o parse do QR não completa **então** a tela oferece fotografar o cupom.
- **CA-05** (RF-05) — **Dado** um rascunho de entrada aberto **quando** volto a Comprar **então** consigo continuar esse rascunho.
- **CA-06** (RF-06) — **Dado** `/entrada?mode=text` **quando** abro autenticado **então** caio na entrada por texto, dentro do fluxo novo.
- **CA-07** (RF-07, RN-01) — **Dado** o preview **quando** confirmo **então** o estoque atualiza; **quando** cancelo **então** o estoque permanece.
- **CA-08** (RN-02) — **Dado** um parse de foto concluído **quando** inspeciono o armazenamento do app e da API **então** a imagem não está persistida.
- **CA-09** (RN-03) — **Dado** o app sem conexão **quando** tento Comprar **então** o parse não dispara e a mensagem pede rede.

## Fora de escopo
- Novas UFs de NF-e.
- Parse assíncrono da foto.
- Conferência com nota real — pendência operacional já listada no status.
- Mudar o motor de parse.

## Perguntas em aberto
- —
