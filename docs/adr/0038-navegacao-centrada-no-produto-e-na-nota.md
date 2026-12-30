# ADR-0038 — Navegação centrada no produto e na leitura da nota

**Status:** aceita
**Data:** 2026-12-30
**Origem:** spec [033](../specs/033-inicio-e-mapa-de-navegacao/spec.md)

## Contexto
Hoje o mapa autenticado trata Entrada e Baixa como destinos de primeiro nível. A tela de entrada abre no modo texto. O botão “Scanner de NF” do painel desktop está desligado. O uso principal em casa é registrar a compra pela nota e, no dia a dia, olhar o produto para usar ou repor.

As regras de produto não mudam: nenhuma escrita de estoque sem preview confirmado; a imagem do cupom continua só em memória ([ADR-0009](./0009-imagem-do-cupom-nao-e-persistida.md)).

## Decisão
1. **Quatro destinos no polegar:** Início, Estoque, Lista e Mais. O centro da pílula é **Comprar**, que abre a leitura da nota (QR da NF-e, com foto como alternativa imediata).
2. **Entrada e Baixa deixam de ser abas.** Continuam existindo como fluxos. As rotas `/entrada` e `/baixa` redirecionam para o fluxo novo, para não quebrar atalhos, alertas e o assistente.
3. **A página do produto é o hub do dia a dia:** quantidade, Usei, Acabou, Comprei mais, editar e histórico. Baixa por texto ou voz para vários itens permanece acessível a partir do Estoque e de Mais.
4. **Formulário e texto ficam secundários.** Cadastro manual, entrada por texto e voz continuam disponíveis, um toque abaixo da leitura da nota.
5. **Preview obrigatório** em toda entrada e baixa, inclusive nos atalhos do produto.

## Alternativas consideradas
- **Manter Entrada e Baixa na navegação** — o fluxo principal compete com telas de formulário.
- **Uma única página “movimentar estoque”** — junta compra e consumo, que acontecem em momentos diferentes (mercado × cozinha).
- **Remover as rotas `/entrada` e `/baixa`** — quebraria links de alerta, chat e favoritos.

## Consequências
- Positivas: o polegar chega mais rápido na nota e no produto; o cadastro por formulário deixa de ser o caminho padrão.
- Negativas / custos aceitos: quem já usa `/entrada` e `/baixa` passa por um redirecionamento; a baixa de vários itens fica um nível abaixo.
- O que faria revisitar a decisão: o uso real mostrar que a baixa por texto é tão frequente quanto a compra, a ponto de merecer aba própria.
