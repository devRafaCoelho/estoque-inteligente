# 019 — Tasks: Base TypeScript do web

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-199 |
| CA-02 | EI-200 |
| CA-03 | EI-200 |
| CA-04 | EI-200 |
| CA-05 | EI-201 |
| CA-06 | EI-202 |
| CA-07 | EI-199 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-199-web-typescript-base` | EI-199, EI-200, EI-201, EI-202 | [#94](https://github.com/devRafaCoelho/estoque-inteligente/pull/94) |

---

## Implementação

- [x] **EI-199. Configurar TypeScript, lint e Vitest no web**
  - **Atende:** CA-01, CA-07 (RF-01, RNF-01, RF-06)
  - **Camada:** web
  - **Depende de:** —
  - **Problema:** O web está fora das verificações.
  - **Onde:** `apps/web/`, `eslint.config.js`, `.prettierignore` (alterar).
  - **Fix:** Adicionar `tsconfig`, scripts, Vitest e limitar deploys à `main`.
  - **Precedente:** `packages/contracts`.
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Gate e build passam.
  - **Validação:** manual
  - **Teste:** `pnpm verify` e `pnpm --filter @estoque/web build` + cenários:
    1. Dado o repositório então o TypeScript do web é checado e o build gera os contratos antes.
  - **Done:** `tsconfig.json`, scripts de typecheck e teste, Vitest, lint, Prettier e deploys da Vercel só na `main`.
  - **Resultado:** pass — Typecheck e build do web passaram. Gate: `pnpm verify` passou.
  - **Achados:** O Vite foi para a versão 8, a mesma usada pelo Vitest da API; o Vite 7 quebrava a configuração de testes da API.
  - **Aprendizado:** `apps/web/tsconfig.json` estende a base do monorepo, e o `pnpm verify` passa a cobrir o web.

- [x] **EI-200. Criar o cliente HTTP tipado**
  - **Atende:** CA-02, CA-03, CA-04 (RF-02, RF-03, RN-01)
  - **Camada:** web
  - **Depende de:** EI-199
  - **Problema:** As chamadas não têm tipo nem leem `detail`.
  - **Onde:** `apps/web/src/shared/api-client/` (novo).
  - **Fix:** Implementar cliente, `ApiError` e mensagens.
  - **Precedente:** `services/apiClient.js`.
  - **Conceito:** Erros RFC 9457 — `06-api-rest.md` §5
  - **Aceite:** Respostas validadas e erros legíveis.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/api-client/client.spec.ts` (criar) + cenários:
    1. Dado uma resposta fora do contrato então rejeita com erro tratado e reporta a falha.
  - **Done:** Cliente HTTP genérico, `ApiError` e funções de mensagem em `shared/api-client/`.
  - **Resultado:** pass — `client.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `ApiError.fromResponse` lê `detail` e `errors` do RFC 9457 e aceita o formato antigo enquanto a API anterior estiver no ar.

- [x] **EI-201. Integrar o Sentry**
  - **Atende:** CA-05 (RF-04, RN-02, RNF-02)
  - **Camada:** web
  - **Depende de:** EI-200
  - **Problema:** Erros do navegador são invisíveis.
  - **Onde:** `apps/web/src/shared/monitoring/` (novo).
  - **Fix:** Carregar o Sentry sob demanda e criar a tela de recuperação.
  - **Precedente:** —
  - **Conceito:** Observabilidade no front — `08-observabilidade.md` §12
  - **Aceite:** Eventos limpos e integração opcional.
  - **Validação:** unit
  - **Teste:** `apps/web/src/shared/monitoring/monitoring.spec.ts` (criar) + cenários:
    1. Dado um evento de erro então tokens e query strings foram removidos; sem DSN nada é iniciado.
  - **Done:** Sentry carregado sob demanda, limpeza de eventos e `ErrorBoundary`.
  - **Resultado:** pass — `monitoring.spec.ts` passou. Gate: `pnpm verify` passou.
  - **Achados:** Não há projeto Sentry configurado; a integração fica desligada até `VITE_SENTRY_DSN` ser definido.
  - **Aprendizado:** `shared/monitoring/` envia só erros, sem dados pessoais, e anexa o `X-Request-Id` para ligar o erro ao log da API.

- [x] **EI-202. Converter a base compartilhada**
  - **Atende:** CA-06 (RF-05)
  - **Camada:** web
  - **Depende de:** EI-200
  - **Problema:** As features dependem de código comum em JavaScript.
  - **Onde:** `apps/web/src/shared/` e `.dependency-cruiser.cjs`.
  - **Fix:** Converter utilitários, componentes, sessão e chamadas à API e declarar as fronteiras.
  - **Precedente:** `tools/arch-rules.test.mjs`.
  - **Conceito:** Qualidade automatizada — `04-arquitetura.md` §8
  - **Aceite:** Fronteiras verificadas.
  - **Validação:** unit
  - **Teste:** `tools/arch-rules.test.mjs` (estender) + cenários:
    1. Dado o código compartilhado então ele não depende de features nem de `app/`.
  - **Done:** Utilitários, componentes, sessão e chamadas compartilhadas convertidos; duas regras de fronteira no dependency-cruiser.
  - **Resultado:** pass — `tools/arch-rules.test.mjs` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `web-base-independent` e `web-features-no-app` em `.dependency-cruiser.cjs` impedem que a base dependa das telas.

---

## Decisões tomadas
1. **Um PR para a spec** — as tasks formam uma entrega única e poupam o limite diário de deploys.

## Fora de escopo
- Conversão das telas de cada feature — spec 021.

## Follow-ups
- —
