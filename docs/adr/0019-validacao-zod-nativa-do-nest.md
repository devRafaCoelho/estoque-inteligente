# ADR-0019 — Validar e documentar com o suporte nativo do Nest a Standard Schema

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [003](../specs/003-api-nest-esqueleto/spec.md)

## Contexto
Os contratos da API são schemas Zod em `packages/contracts` ([ADR-0003](./0003-monorepo-com-contratos-compartilhados.md)). A arquitetura alvo previa o `nestjs-zod` para ligar esses schemas ao Nest. Em 2026-12-29, a versão estável do Nest é a 12 e o `nestjs-zod` 5.6 declara suporte só até o Nest 11.

O Nest 12 aceita qualquer biblioteca compatível com Standard Schema, como o Zod 4: `StandardSchemaValidationPipe` para a entrada, `StandardSchemaSerializerInterceptor` para a saída e conversão desses schemas para OpenAPI no `@nestjs/swagger`.

## Decisão
- A API usa o Nest 12 e os recursos nativos de Standard Schema para validar a entrada, validar a saída e gerar o OpenAPI.
- Os schemas de `packages/contracts` são passados direto aos decorators do Nest, sem classes DTO intermediárias.
- `docs/02-arquitetura.md` e `.cursor/rules/api-convencoes.mdc` deixam de citar o `nestjs-zod` quando esta decisão for aplicada.

## Alternativas consideradas
- **Ficar no Nest 11 com `nestjs-zod`** — começa o projeto numa versão anterior do framework só para manter uma biblioteca de terceiros.
- **Forçar o `nestjs-zod` no Nest 12** — funciona fora do suporte declarado e pode quebrar a cada atualização.
- **Pipe e geração de OpenAPI próprios** — duplica o que o framework já oferece.

## Consequências
- Positivas: uma dependência a menos; o mesmo schema serve à validação e à documentação.
- Negativas / custos aceitos: o recurso é recente no Nest e tem menos exemplos na comunidade; o formato de erro de validação precisa de uma `exceptionFactory` própria.
- O que faria revisitar a decisão: um schema necessário que o conversor nativo não consiga representar no OpenAPI.
