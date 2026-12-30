# 018 — Tasks: Desligar a API legada

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-193 |
| CA-02 | EI-195 |
| CA-03 | EI-194 |
| CA-04 | EI-196 |
| CA-05 | EI-197 |
| CA-06 | EI-198 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-191-assistant-routes` | EI-193, EI-194, EI-195, EI-196 | [#91](https://github.com/devRafaCoelho/estoque-inteligente/pull/91) |
| `docs/ei-197-close-stage-6` | EI-197, EI-198 | [#92](https://github.com/devRafaCoelho/estoque-inteligente/pull/92) |

---

## Remoção

- [x] **EI-193. Servir tudo pelo Nest**
  - **Atende:** CA-01 (RF-01)
  - **Camada:** api
  - **Depende de:** EI-192
  - **Problema:** O despachante não tem mais função.
  - **Onde:** `apps/api/src/server.ts` e `bootstrap.ts` (alterar).
  - **Fix:** Usar o servidor do Nest e remover `legacy-bridge/`.
  - **Precedente:** `startup/shutdown.ts`.
  - **Conceito:** Strangler Fig — Martin Fowler, "StranglerFigApplication"
  - **Aceite:** Rota desconhecida em Problem Details.
  - **Validação:** integration
  - **Teste:** `apps/api/test/server.int.spec.ts` (novo) + cenários:
    1. Dado rota desconhecida então 404.
  - **Done:** `server.ts` usa o servidor HTTP do Nest; `legacy-bridge/` e o campo `upstream` saíram.
  - **Resultado:** pass — `test/server.int.spec.ts`: 11 testes. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** O desligamento gracioso continua controlando o mesmo servidor, sem os hooks do Nest.

- [x] **EI-194. Desvincular os testes do legado**
  - **Atende:** CA-03 (RF-03)
  - **Camada:** api
  - **Depende de:** EI-193
  - **Problema:** Testes executam código legado.
  - **Onde:** `apps/api/test/` e `apps/api/prisma/` (alterar).
  - **Fix:** Trocar por dados fixos e preservar o fluxo ponta a ponta.
  - **Precedente:** `test/contract-client.ts`.
  - **Conceito:** —
  - **Aceite:** A suíte passa sem o legado.
  - **Validação:** integration
  - **Teste:** `apps/api/test/account-auth.int.spec.ts` (alterar) + cenários:
    1. Dado hash legado então login aceito.
  - **Done:** Respostas do legado gravadas em `test/fixtures/legacy/`; token HS256 fixo; fluxo movido para `tools/api-flow.mjs`.
  - **Resultado:** pass — `account-auth.int.spec.ts` e `pnpm test:e2e` passaram. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-195. Remover `legacy/` do repositório**
  - **Atende:** CA-02 (RF-02)
  - **Camada:** infra
  - **Depende de:** EI-194
  - **Problema:** O código legado segue no workspace.
  - **Onde:** `legacy/`, `pnpm-workspace.yaml`, `.dependency-cruiser.cjs` (alterar).
  - **Fix:** Apagar a pasta e as referências.
  - **Precedente:** —
  - **Conceito:** —
  - **Aceite:** Nenhuma referência restante.
  - **Validação:** manual
  - **Teste:** Busca no repositório + cenários:
    1. Dado `git grep` então nada encontrado.
  - **Done:** `legacy/` e suas referências removidos.
  - **Resultado:** pass — `git grep` sem referências em código e configuração. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-196. Ajustar a imagem Docker**
  - **Atende:** CA-04 (RNF-02)
  - **Camada:** infra
  - **Depende de:** EI-195
  - **Problema:** A imagem copia o legado.
  - **Onde:** `apps/api/Dockerfile` e `tools/smoke-image.mjs` (alterar).
  - **Fix:** Retirar o legado da imagem e do teste.
  - **Precedente:** `apps/api/Dockerfile`.
  - **Conceito:** Docker e graceful shutdown — `05-docker-kubernetes.md` §2
  - **Aceite:** Teste da imagem passa.
  - **Validação:** manual
  - **Teste:** `pnpm test:image` + cenários:
    1. Dado SIGTERM então saída 0.
  - **Done:** Imagem e teste de fumaça sem o legado.
  - **Resultado:** pass — `pnpm test:image` passou. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

---

## Encerramento

- [x] **EI-197. Validar a etapa no navegador**
  - **Atende:** CA-05 (RN-02)
  - **Camada:** web
  - **Depende de:** EI-196
  - **Problema:** É preciso confirmar que o web legado funciona.
  - **Onde:** `apps/web` local.
  - **Fix:** Percorrer alertas, chat e preview. Também cobre 016 CA-15 e 017 CA-10.
  - **Precedente:** EI-176.
  - **Conceito:** —
  - **Aceite:** Os fluxos funcionam.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador + cenários:
    1. Dado uma proposta no chat então o preview abre.
  - **Done:** Roteiro percorrido no web local sem alterar `apps/web`.
  - **Resultado:** pass — Login; alertas exibidos, um marcado como lido e depois todos; respostas do chat sobre estoque, lista e gastos; lista sugerida salva; previews de entrada e de baixa abertos pelo chat e confirmados; produtos, painel e financeiro atualizados. Nenhuma resposta de erro no log da API. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-198. Encerrar a Etapa 6**
  - **Atende:** CA-06 (RF-04)
  - **Camada:** api
  - **Depende de:** EI-197
  - **Problema:** A documentação precisa refletir o fim da etapa.
  - **Onde:** `docs/`, `AGENTS.md`, `.cursor/rules/` e READMEs (alterar).
  - **Fix:** Atualizar status, arquitetura, deploy, roadmap e aprendizado.
  - **Precedente:** EI-177.
  - **Conceito:** —
  - **Aceite:** Etapa 6 consta como concluída.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos + cenários:
    1. Dado os documentos então a Etapa 6 consta como concluída.
  - **Done:** Status, arquitetura, banco, deploy, roadmap, aprendizado, regras e READMEs atualizados.
  - **Resultado:** pass — Leitura dos documentos: Etapa 6 consta como concluída. Gate: `pnpm verify` passou.
  - **Achados:** O disparo manual do workflow de jobs em produção falhou: a API não respondeu em `/health` e, depois, seguia numa versão anterior à Etapa 5. A causa provável é o status de falha da Vercel (limite diário de deploys), que impede o deploy automático do Render.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Remoção num único PR** — servidor, testes e build dependem uns dos outros. O PR também leva EI-191 e EI-192.

## Fora de escopo
- Conversão do web — Etapa 7.

## Follow-ups
- —
