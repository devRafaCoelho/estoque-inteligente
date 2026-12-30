# ADR-0031 — Organizar o web por feature e validar toda resposta da API com os contratos

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [019](../specs/019-web-typescript-base/spec.md)

## Contexto
A Etapa 7 converte cerca de 19 mil linhas de JavaScript para TypeScript ([ADR-0006](./0006-web-react-vite-typescript-sem-next.md)). É preciso decidir como o cliente HTTP usa os contratos ([ADR-0003](./0003-monorepo-com-contratos-compartilhados.md)) e como as features se relacionam, já que várias telas usam dados e componentes de outras.

## Decisão
1. **Validação em tempo de execução.** Toda chamada do cliente HTTP recebe o schema Zod da resposta. Uma resposta fora do contrato vira erro tratado e é reportada ao monitoramento.
2. **Quatro áreas.** `app/` compõe a aplicação; `features/<contexto>/` guarda telas e regras de cada área; `shared/` guarda o que é comum; `platform/` isola recursos do dispositivo. `shared/` e `platform/` não importam features, e features não importam `app/`. O dependency-cruiser verifica isso.
3. **Compartilhamento entre features.** Chamadas à API, sessão e componentes usados por mais de uma feature ficam em `shared/`. Uma feature pode importar outra, desde que sem ciclo.
4. **Formulários.** Os schemas de formulário são derivados dos schemas de contrato e acrescentam só o que é da interface, como confirmação de senha e campos numéricos digitados.
5. **Monitoramento opcional.** O Sentry só é carregado quando `VITE_SENTRY_DSN` existe, sem dados pessoais e sem gravação de sessão.

## Alternativas consideradas
- **Usar só os tipos inferidos** — economiza o Zod no bundle, mas uma divergência aparece como erro obscuro dentro da tela.
- **Gerar o cliente a partir do OpenAPI** — acrescenta uma etapa de geração quando os schemas já estão no monorepo.
- **Proibir qualquer import entre features** — empurraria telas inteiras para `shared/` ou exigiria composição excessiva em `app/`.
- **Introduzir uma biblioteca de cache de dados** — muda o comportamento de todas as telas ao mesmo tempo que a conversão.

## Consequências
- Positivas: divergências de contrato aparecem na borda; as fronteiras são verificadas no CI; a conversão preserva o comportamento.
- Negativas / custos aceitos: o Zod entra no bundle; uma versão antiga da API com formato diferente passa a falhar na tela; imports entre features exigem atenção.
- O que faria revisitar a decisão: o custo do Zod no bundle incomodar ou os imports entre features se tornarem difíceis de acompanhar.
