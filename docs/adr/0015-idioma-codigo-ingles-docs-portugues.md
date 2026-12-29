# ADR-0015 — Código em inglês, documentação em português

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O código legado mistura inglês (nomes) e português (mensagens, comentários). A documentação e o aprendizado são em português.

## Decisão
- **Inglês:** identificadores (classes, funções, variáveis), nomes de arquivos de código, rotas, tabelas e colunas, mensagens de commit, nomes de eventos e testes (`describe`/`it`).
- **Português:** documentação (`docs/`, ADRs, specs, tasks), comentários de código, textos exibidos ao usuário e mensagens de erro voltadas ao usuário (`detail` do RFC 9457).
- Correspondência de termos no glossário de [01-produto.md](../01-produto.md).

## Alternativas consideradas
- **Tudo em português** — mistura com APIs e bibliotecas em inglês; menos comum no mercado.
- **Tudo em inglês** — documentação de estudo fica mais cansativa sem ganho.

## Consequências
- Positivas: código no padrão de mercado; docs confortáveis para estudo.
- Negativas: duas línguas no repositório; o glossário precisa ser mantido.
