# 004 — Tasks: Strangler Fig e deploy em container

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres e imagem em container), GitHub Actions e produção pessoal
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-040 |
| CA-02 | EI-041, EI-042 |
| CA-03 | EI-042 |
| CA-04 | EI-044 |
| CA-05 | EI-044 |
| CA-06 | EI-044 |
| CA-07 | EI-043 |
| CA-08 | EI-041 |
| CA-09 | EI-045 |
| CA-10 | EI-045 |
| CA-11 | EI-048 |
| CA-12 | EI-046 |
| CA-13 | EI-047, EI-048 |
| CA-14 | EI-049 |
| CA-15 | EI-050 |
| CA-16 | EI-051 |
| CA-17 | EI-051 |
| CA-18 | EI-044 |
| CA-19 | EI-052 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `docs/ei-040-strangler-spike` | EI-040 | [#22](https://github.com/devRafaCoelho/estoque-inteligente/pull/22) |
| `feat/ei-041-one-process` | EI-041, EI-042, EI-043, EI-044, EI-045 | [#24](https://github.com/devRafaCoelho/estoque-inteligente/pull/24) |
| `feat/ei-046-container-lifecycle` | EI-046, EI-047 | [#25](https://github.com/devRafaCoelho/estoque-inteligente/pull/25) |
| `feat/ei-048-docker-image` | EI-048, EI-049 | [#26](https://github.com/devRafaCoelho/estoque-inteligente/pull/26) |
| `docs/ei-050-production-cutover` | EI-050, EI-052 | [#27](https://github.com/devRafaCoelho/estoque-inteligente/pull/27) |
| `docs/ei-051-close-stage-2` | EI-051 | [#28](https://github.com/devRafaCoelho/estoque-inteligente/pull/28) |

---

## Spike

- [x] **EI-040. Validar a convivência de Nest e legado num spike**
  - **Atende:** CA-01 (RF-01)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** —
  - **Problema:** Não está confirmado que Nest 12 e o Express legado convivem no mesmo processo.
  - **Onde:** `docs/specs/004-strangler-fig/design.md`, seção Spike (alterar); painel do Render.
  - **Fix:** Montar um despachante descartável, conferir cada ponto do design e registrar o resultado e a decisão. Descartar o código.
  - **Precedente:** `legacy/api/src/app.js`.
  - **Conceito:** —
  - **Aceite:** Cada ponto do spike tem resultado e há uma decisão registrada.
  - **Validação:** manual
  - **Teste:** Código descartável e painel do Render:
    1. Dado o despachante de teste quando envio JSON, multipart, preflight e rotas públicas então o legado responde como sozinho.
    2. Dado o serviço no Render quando abro a troca de origem então o runtime Docker está disponível.
  - **Done:** Spike executado e descartado; resultados e decisão registrados na seção Spike do `design.md`.
  - **Resultado:** pass — Os seis pontos foram confirmados. As nove respostas comparadas foram idênticas às do legado avulso, e a decisão é seguir com o despachante. Gate: `pnpm verify` passou.
  - **Achados:** O roteador do Nest tem uma rota curinga `/{*splat}` para middlewares, que o despachante ignora. No Render, o diálogo de troca de runtime não pede o Dockerfile Path.


## Processo único

- [x] **EI-041. Criar a ponte com o legado**
  - **Atende:** CA-02, CA-08 (RF-02, RN-05, RF-05)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-040
  - **Problema:** O único ponto de entrada do legado abre a própria porta e altera o schema na subida.
  - **Onde:** `legacy/api/src/embedded.js` (novo); `apps/api/src/legacy-bridge/legacy-app.ts` (novo); `apps/api/package.json`, `.dependency-cruiser.cjs` e `tools/arch-rules.test.mjs` (alterar).
  - **Fix:** Expor a aplicação, o aquecimento de e-mail e Google e o fechamento do pool, sem `ensureSchemaMigrations` nem `ensureReferenceData`. Ligar `@estoque/api` a `@estoque/legacy-api` e restringir o acesso à ponte. Manter o tratamento de exceções não capturadas.
  - **Precedente:** `legacy/api/src/index.js`.
  - **Conceito:** —
  - **Aceite:** Só `legacy-bridge/` acessa o legado e a subida não altera schema nem catálogos.
  - **Validação:** integration
  - **Teste:** `apps/api/src/legacy-bridge/legacy-app.int.spec.ts` (criar):
    1. Dado um banco migrado sem catálogos quando o processo sobe então os catálogos continuam vazios e os índices não são recriados.
    2. Dado um import do legado fora da ponte quando rodo o lint de arquitetura então ele falha.
  - **Done:** `legacy/api/src/embedded.js`, `legacy-bridge/legacy-app.ts` e a regra `legacy-bridge-only`.
  - **Resultado:** pass — Na subida os catálogos ficaram vazios e os índices mantiveram o mesmo OID. Importar o legado fora da ponte falha no lint de arquitetura. Gate: `pnpm verify` passou.
  - **Achados:** A regra libera `apps/api/test/`, para os testes de integração substituírem a leitura do cupom por IA.

- [x] **EI-042. Despachar cada requisição para o Nest ou para o legado**
  - **Atende:** CA-02, CA-03 (RF-02, RN-05)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-041
  - **Problema:** Nest e legado ainda atendem em portas separadas.
  - **Onde:** `apps/api/src/legacy-bridge/dispatcher.ts` e `apps/api/src/server.ts` (novos); `apps/api/src/main.ts` e `app.setup.ts` (alterar).
  - **Fix:** O usuário escreve a extração automática das rotas do Nest e o despachante, incluindo `HEAD` e preflight. O agente monta o servidor HTTP.
  - **Precedente:** Resultado do spike no design.
  - **Conceito:** Strangler Fig — Martin Fowler, "StranglerFigApplication"
  - **Aceite:** Rotas do Nest vão ao Nest e todo o resto vai ao legado.
  - **Validação:** unit
  - **Teste:** `apps/api/src/legacy-bridge/dispatcher.spec.ts` (criar) e `apps/api/test/single-process.int.spec.ts`:
    1. Dado uma rota registrada quando despacho então escolho o Nest; fora dela, o legado.
    2. Dado uma rota de teste do Nest sob `/api/products` quando chamo essa rota e outra do prefixo então cada lado atende a sua.
  - **Done:** `dispatcher.ts`, `nest-routes.ts` e `server.ts`.
  - **Resultado:** pass — `/health` e `/api/docs` foram ao Nest, `/api/products` e `/api-docs` ao legado, e uma rota de teste sob `/api/products` foi separada corretamente. Gate: `pnpm verify` passou.
  - **Achados:** O casamento de caminhos é feito pelo próprio despachante, com as regras do Express. Sintaxe além de `:id` interrompe a subida.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-043. Registrar as requisições do legado**
  - **Atende:** CA-07 (RF-04, RNF-06)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-042
  - **Problema:** As requisições atendidas pelo legado não têm id de correlação.
  - **Onde:** `apps/api/src/shared/logging/` (alterar).
  - **Fix:** O usuário leva o log para antes do despachante, acrescenta `upstream` e mascara o token do link compartilhado.
  - **Precedente:** `apps/api/src/shared/logging/logger.ts`.
  - **Conceito:** Logs estruturados — `08-observabilidade.md` §2
  - **Aceite:** Um log por requisição, com `upstream` e sem o token do link.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/logging/logging.spec.ts` (alterar):
    1. Dado uma chamada à lista compartilhada quando termina então há um log com `requestId`, `upstream` e o token mascarado.
  - **Done:** Log movido para antes do despachante, com `upstream` e máscara do token.
  - **Resultado:** pass — Um log por requisição, com `requestId`, `upstream` e `:token` no lugar do token. Gate: `pnpm verify` passou.
  - **Achados:** O log de requisição antigo do legado, ativo só em `http` e `debug`, foi desligado no modo embutido para não duplicar nem expor o token.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-044. Provar a paridade com o legado avulso**
  - **Atende:** CA-04, CA-05, CA-06, CA-18 (RF-03, RN-01, RN-03, RNF-05)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-043
  - **Problema:** Não há prova de que o legado responde igual dentro do processo único.
  - **Onde:** `apps/api/test/single-process.int.spec.ts` (novo).
  - **Fix:** Comparar as respostas do legado avulso e do processo único para JSON, multipart, CORS e erros. Medir a latência localmente.
  - **Precedente:** `legacy/api/tests/apiFlow.test.mjs`.
  - **Conceito:** —
  - **Aceite:** Respostas iguais e acréscimo de mediana abaixo de 10 ms.
  - **Validação:** integration
  - **Teste:** `apps/api/test/single-process.int.spec.ts` (criar):
    1. Dado JSON válido, grande e inválido quando envio aos dois então as respostas são iguais.
    2. Dado um upload quando envio então chega em memória, o excesso recebe `413` e nada vai para o disco.
    3. Dado preflight, rota pública, sem token e inexistente quando comparo então são iguais.
  - **Done:** `apps/api/test/single-process.int.spec.ts`.
  - **Resultado:** pass — Respostas idênticas para JSON, upload, CORS e erros. Acréscimo de mediana abaixo de 0,1 ms em 1000 chamadas por rota. Gate: `pnpm verify` passou.
  - **Achados:** —

- [x] **EI-045. Usar o processo único no desenvolvimento e no e2e**
  - **Atende:** CA-09, CA-10 (RF-06, RF-07, RN-01)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-044
  - **Problema:** `pnpm dev` sobe duas APIs e o e2e usa o legado avulso.
  - **Onde:** `apps/api/.env.example`, `apps/api/src/shared/config/config.ts`, `legacy/api/package.json`, `tools/run-e2e.mjs`, `tools/db-setup.mjs`, `tools/dev-api.mjs` e `README.md` (alterar).
  - **Fix:** Reunir as variáveis em `apps/api/.env`, usar a porta 3001, renomear o `dev` do legado e rodar o e2e contra o processo único esperando `/health`.
  - **Precedente:** `tools/run-e2e.mjs`.
  - **Conceito:** —
  - **Aceite:** `pnpm dev` sobe um servidor na 3001 e o e2e passa sem mudar as verificações.
  - **Validação:** browser
  - **Teste:** `pnpm test:e2e` e clone limpo:
    1. Dado o processo único quando rodo o teste de fluxo então passa.
    2. Dado um clone limpo quando sigo o README então crio conta e vejo o painel em `localhost:5173`.
  - **Done:** Ambiente único em `apps/api/.env`, porta 3001, `dev:legacy` e e2e contra `dist/main.js`.
  - **Resultado:** pass — O teste de fluxo passou 25 de 25. Num clone limpo, o cadastro levou ao painel em `localhost:5173`. Gate: `pnpm verify` passou.
  - **Achados:** —


## Ciclo de vida do container

- [x] **EI-046. Aplicar migrations pendentes na subida**
  - **Atende:** CA-12 (RF-09)
  - **Camada:** api
  - **Modo:** agente
  - **Depende de:** EI-045
  - **Problema:** O Render Free não tem pré-deploy para aplicar migrations.
  - **Onde:** `apps/api/src/startup/migrate.ts` e `apps/api/src/container.ts` (novos); `apps/api/src/shared/config/` e `apps/api/package.json` (alterar).
  - **Fix:** Derivar a URL direta, comparar as migrations com `_prisma_migrations` e só chamar a CLI e o seed quando houver pendência. Recusar banco com tabelas e sem histórico.
  - **Precedente:** `tools/db-setup.mjs`.
  - **Conceito:** —
  - **Aceite:** Migrations antes de abrir a porta; CLI dispensada sem pendências; falha encerra o processo.
  - **Validação:** integration
  - **Teste:** `apps/api/src/startup/migrate.spec.ts` e `apps/api/src/startup/migrate.int.spec.ts` (criar):
    1. Dado uma URL com pooler do Neon quando derivo então obtenho a URL direta.
    2. Dado um banco vazio quando subo então migrations e seed são aplicados; na segunda subida a CLI não roda.
    3. Dado uma migration com erro quando subo então o processo encerra com erro.
  - **Done:** `src/startup/migrate.ts`, `src/container.ts` e `DIRECT_DATABASE_URL`. `pg` e `prisma` passaram a dependências de produção.
  - **Resultado:** pass — Banco vazio migrado e semeado antes de `/health`; na segunda subida a CLI não rodou; migration com erro encerrou o processo com código 1. Gate: `pnpm verify` passou.
  - **Achados:** A CLI recebe uma configuração temporária, o que dispensa `prisma.config.ts` na imagem e permite testar uma migration quebrada.

- [x] **EI-047. Desligar o servidor de forma graciosa**
  - **Atende:** CA-13 (RF-10, RNF-02)
  - **Camada:** api
  - **Modo:** pair
  - **Depende de:** EI-046
  - **Problema:** Um `SIGTERM` derruba requisições em andamento.
  - **Onde:** `apps/api/src/startup/shutdown.ts` (novo); `apps/api/src/server.ts` e `main.ts` (alterar).
  - **Fix:** O usuário escreve o encerramento: parar de aceitar conexões, esperar as ativas, fechar Nest, Prisma e o pool do legado, com limite de 20 segundos.
  - **Precedente:** `legacy/api/src/index.js`.
  - **Conceito:** Graceful shutdown — `05-docker-kubernetes.md` §2
  - **Aceite:** Requisições em andamento terminam e o processo sai com 0.
  - **Validação:** unit
  - **Teste:** `apps/api/src/startup/shutdown.spec.ts` (criar):
    1. Dado uma requisição em andamento quando desligo então ela termina antes do fechamento.
    2. Dado uma conexão presa quando o limite passa então ela é encerrada à força.
  - **Done:** `src/startup/shutdown.ts` e `src/bootstrap.ts`.
  - **Resultado:** pass — A requisição em andamento terminou antes do fechamento e a conexão presa foi encerrada após o prazo. Gate: `pnpm verify` passou.
  - **Achados:** O dependency-cruiser passou a ignorar `apps/api/dist/`, que acusava a ponte compilada.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.


## Imagem Docker

- [x] **EI-048. Criar a imagem Docker da API**
  - **Atende:** CA-11, CA-13 (RF-08, RNF-03, RNF-04, RF-10, RNF-02)
  - **Camada:** infra
  - **Modo:** pair
  - **Depende de:** EI-047
  - **Problema:** A API não tem imagem para rodar em container.
  - **Onde:** `apps/api/Dockerfile`, `.dockerignore` e `tools/smoke-image.mjs` (novos).
  - **Fix:** O usuário escreve o Dockerfile multi-stage com usuário `node`. O agente escreve o `.dockerignore` e o teste de fumaça.
  - **Precedente:** `docker-compose.yml`.
  - **Conceito:** Dockerfile multi-stage — `05-docker-kubernetes.md` §2
  - **Aceite:** Imagem sem root, sem `.env` e sem o web, abaixo de 300 MB em repouso.
  - **Validação:** integration
  - **Teste:** `tools/smoke-image.mjs` (criar):
    1. Dado a imagem quando inspeciono então o usuário não é root e não há `.env` nem código do web.
    2. Dado o container no ar quando envio `SIGTERM` então sai com 0 em até 25 segundos.
  - **Done:** `apps/api/Dockerfile`, `.dockerignore` e `tools/smoke-image.mjs`.
  - **Resultado:** pass — Imagem roda como `node`, sem `.env` nem web, com cerca de 124 MB em repouso. No `SIGTERM`, a requisição em andamento terminou e o container saiu com 0 em menos de 1 segundo. Gate: `pnpm verify` passou.
  - **Achados:** A imagem tem cerca de 200 MB comprimida. O OpenSSL foi instalado para o motor de migrations do Prisma.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-049. Testar a imagem no CI**
  - **Atende:** CA-14 (RF-11, RNF-08)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-048
  - **Problema:** Uma imagem quebrada poderia chegar à `main`.
  - **Onde:** `.github/workflows/ci.yml` (alterar).
  - **Fix:** Construir a imagem e rodar o teste de fumaça dentro de um job obrigatório.
  - **Precedente:** Job `e2e` do workflow.
  - **Conceito:** —
  - **Aceite:** Falha no build ou na subida da imagem bloqueia o merge.
  - **Validação:** manual
  - **Teste:** CI do PR e comando local:
    1. Dado uma imagem que não sobe quando rodo o teste de fumaça então ele falha.
    2. Dado o PR quando o CI roda então a imagem é testada e o total fica abaixo de 10 minutos.
  - **Done:** Build e teste de fumaça da imagem no job obrigatório `e2e`.
  - **Resultado:** pass — Uma imagem que não sobe fez o teste de fumaça falhar. O CI do PR passou em cerca de 2 minutos e 15 segundos. Gate: `pnpm verify` passou.
  - **Achados:** —


## Produção

- [x] **EI-050. Ensaiar e aplicar a baseline em produção**
  - **Atende:** CA-15 (RF-12, RN-04)
  - **Camada:** infra
  - **Modo:** pair
  - **Depende de:** EI-049
  - **Problema:** O banco de produção ainda não tem histórico de migrations.
  - **Onde:** Neon (branches e console) e `apps/api` (CLI do Prisma).
  - **Fix:** O usuário conduz a comparação do schema, o ensaio numa cópia, a branch de segurança e a adoção em produção.
  - **Precedente:** `tools/db-setup.mjs`.
  - **Conceito:** Migrations — `07-banco-de-dados.md` §4
  - **Aceite:** Histórico registrado e mesma contagem de linhas.
  - **Validação:** manual
  - **Teste:** Consultas no Neon:
    1. Dado uma cópia de produção quando adoto a baseline então os dados ficam.
    2. Dado o ensaio aprovado quando repito em produção então as contagens são iguais.
  - **Done:** Schema comparado, ensaio na branch `rehearsal-ei-050`, branch de segurança `backup-pre-baseline` e adoção em produção.
  - **Resultado:** pass — Nenhuma diferença de schema. No ensaio e em produção, as 27 tabelas mantiveram as mesmas 220 linhas e as duas migrations ficaram registradas. Gate: `pnpm verify` passou.
  - **Achados:** A imagem também subiu contra a branch de ensaio. As branches temporárias expiram sozinhas em 1 e 7 dias.
  - **Aprendizado:** não houve prática; a pedido do usuário, o agente fez a implementação.

- [x] **EI-051. Publicar a imagem no Render**
  - **Atende:** CA-16, CA-17 (RF-13, RN-01, RN-02, RNF-01)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-050
  - **Problema:** O Render ainda roda o legado no runtime Node.
  - **Onde:** Painel do Render.
  - **Fix:** Trocar o runtime para Docker no mesmo serviço e ajustar health check e filtros, mantendo o auto-deploy após o CI.
  - **Precedente:** `legacy/api/README.md`, seção Deploy no Render.
  - **Conceito:** —
  - **Aceite:** Mesma URL atendida pelo Nest, sessão preservada e plano Free.
  - **Validação:** browser
  - **Teste:** App em produção e painel do Render:
    1. Dado uma sessão aberta antes da troca quando recarrego o app depois então continuo logado e o painel carrega.
    2. Dado um merge que altera `apps/api` quando o CI passa então o Render inicia o deploy.
  - **Done:** Mesmo serviço do Render no runtime Docker, com Dockerfile Path, health check `/health` e os novos Build Filters.
  - **Resultado:** pass — A sessão aberta antes da troca continuou ativa e o painel carregou com todas as chamadas em `200`. O serviço segue no plano Free. Após o CI do PR #27, o Render fez o auto-deploy em 34 segundos. Gate: `pnpm verify` passou.
  - **Achados:**
    - Sem as credenciais da conta real, a sessão foi validada com uma conta temporária, removida em seguida; o banco voltou às 220 linhas.
    - A troca de runtime apagou os Build Filters, que foram cadastrados de novo.
    - No primeiro deploy, a API abriu a porta cerca de 22 segundos depois do início da implantação.

- [x] **EI-052. Documentar o deploy e a reversão**
  - **Atende:** CA-19 (RF-14, RNF-07)
  - **Camada:** infra
  - **Modo:** agente
  - **Depende de:** EI-051
  - **Problema:** Os guias descrevem o deploy antigo e não há procedimento de reversão.
  - **Onde:** `README.md`, `AGENTS.md`, `apps/api/README.md`, `legacy/api/README.md` e `docs/` (alterar).
  - **Fix:** Descrever o processo único, o deploy em Docker e como voltar ao legado.
  - **Precedente:** `legacy/api/README.md`.
  - **Conceito:** —
  - **Aceite:** Guias atualizados e reversão comprovada.
  - **Validação:** manual
  - **Teste:** Comandos do procedimento de reversão:
    1. Dado um banco migrado quando subo o legado avulso pelos comandos de reversão então o teste de fluxo passa.
  - **Done:** READMEs, `AGENTS.md`, regras do agente e `docs/02` a `04` atualizados; deploy e reversão em `apps/api/README.md`.
  - **Resultado:** pass — Num clone limpo, o legado avulso subiu com os comandos de reversão sobre um banco migrado e o teste de fluxo passou 25 de 25. Gate: `pnpm verify` passou.
  - **Achados:** Voltar ao legado avulso só vale até a primeira rota de negócio ser removida dele.

---

## Decisões tomadas
1. **Uma task `pair` por conceito** do design.
2. **Ponte, despachante, paridade e troca do `dev` no mesmo PR** — separar deixaria a `main` com um servidor incompleto ou duas APIs disputando a porta 3001.
3. **O spike fica com o agente** — é código descartável; a prática acontece no despachante definitivo.
4. **Documentação antes do fechamento** — o merge do PR de documentação comprova o auto-deploy (CA-17), e um PR seguinte registra o resultado.

## Fora de escopo
- Migração de rotas de negócio — Etapas 3 a 6.
- Unificar os Swaggers e converter os logs internos do legado.
- API dentro do Docker Compose no dia a dia.

## Follow-ups
- —
