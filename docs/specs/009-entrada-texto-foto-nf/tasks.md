# 009 — Tasks: Entrada por texto, foto e nota fiscal

**Spec:** [spec.md](./spec.md) · [design.md](./design.md)
**Branches:** curtas, a partir de `main` (ADR-0017); ver tabela Pull requests
**Ambiente de validação:** local (Postgres em container e web em `localhost:5173`)
**Status geral:** concluído em 2026-12-29

## Cobertura
| CA | Tasks |
|----|-------|
| CA-01 | EI-115, EI-118 |
| CA-02 | EI-115, EI-116, EI-118 |
| CA-03 | EI-120, EI-121 |
| CA-04 | EI-108, EI-120, EI-121 |
| CA-05 | EI-108, EI-117, EI-118, EI-121, EI-126 |
| CA-06 | EI-108, EI-109, EI-123, EI-124, EI-125, EI-126 |
| CA-07 | EI-109, EI-122, EI-123, EI-124, EI-125, EI-126 |
| CA-08 | EI-122, EI-123, EI-126 |
| CA-09 | EI-107, EI-111, EI-113, EI-114 |
| CA-10 | EI-119 |
| CA-11 | EI-110, EI-112, EI-118 |
| CA-12 | EI-107, EI-111, EI-113, EI-114 |
| CA-13 | EI-107, EI-111, EI-112, EI-113, EI-114 |
| CA-14 | EI-107, EI-111, EI-113, EI-114 |
| CA-15 | EI-107, EI-124, EI-126 |
| CA-16 | EI-108, EI-116, EI-118, EI-120, EI-121, EI-122, EI-125, EI-127 |
| CA-17 | EI-107, EI-109, EI-111, EI-112, EI-114, EI-118, EI-125 |
| CA-18 | EI-107, EI-114, EI-118, EI-121, EI-126, EI-129 |
| CA-19 | EI-128, EI-129 |

## Pull requests
| Branch | Tasks | PR |
|--------|-------|----|
| `feat/ei-107-intake-foundation` | EI-107, EI-108, EI-109, EI-110 | [#55](https://github.com/devRafaCoelho/estoque-inteligente/pull/55) |
| `feat/ei-111-intake-repository` | EI-111 | [#56](https://github.com/devRafaCoelho/estoque-inteligente/pull/56) |
| `feat/ei-112-product-matching` | EI-112 | [#57](https://github.com/devRafaCoelho/estoque-inteligente/pull/57) |
| `feat/ei-113-intake-draft-routes` | EI-113, EI-114 | [#58](https://github.com/devRafaCoelho/estoque-inteligente/pull/58) |
| `feat/ei-115-text-parsers` | EI-115, EI-116, EI-117 | [#59](https://github.com/devRafaCoelho/estoque-inteligente/pull/59) |
| `feat/ei-118-intake-text-route` | EI-118, EI-119 | [#60](https://github.com/devRafaCoelho/estoque-inteligente/pull/60) |
| `feat/ei-120-intake-photo-route` | EI-120, EI-121 | [#61](https://github.com/devRafaCoelho/estoque-inteligente/pull/61) |
| `feat/ei-122-nf-collectors` | EI-122, EI-123, EI-124 | [#62](https://github.com/devRafaCoelho/estoque-inteligente/pull/62) |
| `feat/ei-125-intake-nf-routes` | EI-125, EI-126 | [#63](https://github.com/devRafaCoelho/estoque-inteligente/pull/63) |
| `test/ei-127-intake-validation` | EI-127, EI-128 | [#64](https://github.com/devRafaCoelho/estoque-inteligente/pull/64) |
| `docs/ei-129-close-intake-drafts` | EI-129 | [#65](https://github.com/devRafaCoelho/estoque-inteligente/pull/65) |

---

## Fundação

- [x] **EI-107. Definir os contratos de entrada e de nota fiscal**
  - **Atende:** CA-09, CA-12, CA-13, CA-14, CA-15, CA-17, CA-18 (RF-04, RN-02, RF-07, RN-03, RF-08, RN-04, RN-11, RF-09, RF-10, RNF-05, RNF-06, RF-11, RN-01)
  - **Camada:** contracts
  - **Depende de:** —
  - **Problema:** As rotas de entrada e de nota fiscal não têm schemas compartilhados.
  - **Onde:** `packages/contracts/src/intake.ts` e `nf.ts` (novos); `index.ts` (alterar).
  - **Fix:** Criar os schemas da tabela de contratos do design, com os limites do Joi, 1 a 200 itens, quantidades entre 0,001 e a capacidade da coluna, `nextCursor` na listagem e `mediaUrl` sempre `null`. `IntakeCreateRequest` recebe `storeName` opcional e `items`. Aceitar os corpos que o web envia.
  - **Precedente:** `legacy/api/src/schemas/intakeSchemas.js` e `legacy/api/src/dto/v1/intakeDto.js`.
  - **Conceito:** —
  - **Aceite:** Todos os contratos existem e aceitam os corpos enviados pelo web.
  - **Validação:** unit
  - **Teste:** `packages/contracts/src/intake.spec.ts` (criar) + cenários:
    1. Dado um corpo de edição no formato do web então ele é aceito.
    2. Dado 201 itens ou quantidade 0,0001 então o corpo é recusado.
    3. Dado uma consulta sem parâmetros então valem `status=draft` e `limit=20`.
  - **Done:** `packages/contracts/src/intake.ts` e `nf.ts` com os contratos de todas as rotas.
  - **Resultado:** pass — `vitest run` em `packages/contracts` (6 cenários novos). Gate: `pnpm verify` passou.
  - **Achados:** `status` chega como texto para que um valor inválido responda `400`, como no legado; `limit` fora de 1–50 responde `422`. `collector-stats` mantém os nomes `state_code` e o ajuste automático de `days` do legado.
  - **Aprendizado:** —

- [x] **EI-108. Configurar IA, upload e notas e tipar o erro 504**
  - **Atende:** CA-04, CA-05, CA-06, CA-16 (RF-02, RN-06, RN-07, RF-03, RN-08, RNF-02, RNF-04)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** A configuração validada da API não conhece as variáveis de IA, upload e notas, e o status `504` cai no tipo genérico.
  - **Onde:** `apps/api/src/shared/config/config.ts`, `apps/api/src/shared/errors/problem.ts` e `apps/api/test/test-config.ts` (alterar).
  - **Fix:** Ler `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_PARSE_DAILY_LIMIT`, `UPLOAD_MAX_MB`, `NF_PRIORITY_STATES` e `NF_MOCK_COLLECTOR` com os padrões e limites do legado. Adicionar o tipo `gateway-timeout` para `504`.
  - **Precedente:** `legacy/api/src/config/env.js`, linhas 18–31.
  - **Conceito:** —
  - **Aceite:** As sete variáveis são validadas e os testes nunca herdam uma chave de IA real.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/config/config.spec.ts` e `apps/api/src/shared/errors/problem-details.filter.spec.ts` (estender) + cenários:
    1. Dado nenhuma variável então `UPLOAD_MAX_MB` vale 8 e o limite diário vale 50.
    2. Dado `UPLOAD_MAX_MB=21` então a configuração é recusada.
    3. Dado um erro `504` então o tipo é `gateway-timeout`.
  - **Done:** Sete variáveis novas na configuração validada e tipo `gateway-timeout` para `504`.
  - **Resultado:** pass — `vitest run config.spec problem-details` (21/21). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** —

- [x] **EI-109. Modelar a chave de acesso e o limite de itens**
  - **Atende:** CA-06, CA-07, CA-17 (RF-03, RN-08, RN-09, RNF-05, RNF-06)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** A validação da chave de acesso só existe no legado, e o agregado `Intake` aceita qualquer número de itens.
  - **Onde:** `apps/api/src/modules/inventory/domain/nf-access-key.ts` (novo); `intake.ts` e `errors.ts` (alterar).
  - **Fix:** Implementar `NfAccessKey` com extração a partir do QR, 44 dígitos, dígito verificador, UF e modelos 55 e 65, preservando os motivos de recusa. Exigir de 1 a 200 itens em `draft` e `edit`; `restore` continua aceitando registros antigos.
  - **Precedente:** `legacy/api/src/services/nf/NfUrlParser.js`, linhas 31–150.
  - **Conceito:** DDD (agregado, value object, linguagem ubíqua) — `04-arquitetura.md` §7
  - **Aceite:** Os casos de `nfUrlParser.test.mjs` passam no domínio e um rascunho novo tem de 1 a 200 itens.
  - **Validação:** unit
  - **Teste:** `domain/nf-access-key.spec.ts` (criar) e `domain/intake.spec.ts` (estender) + cenários:
    1. Dado a URL de um QR então a chave e a UF são extraídas.
    2. Dado um dígito verificador errado então o motivo é `checkDigit`.
    3. Dado 201 itens quando crio um rascunho então é recusado.
  - **Done:** `NfAccessKey` e limite de 1 a 200 itens em `Intake`.
  - **Resultado:** pass — `vitest run inventory/domain` (70/70). Gate: `pnpm verify` passou.
  - **Achados:** O caso legado de normalização de `stateCode` não foi portado, porque a UF agora vem só da chave.
  - **Aprendizado:** `domain/nf-access-key.ts` só cria instâncias válidas, então quem recebe um `NfAccessKey` não revalida dígito, UF nem modelo. O limite de itens ficou no agregado para valer em todas as origens.

- [x] **EI-110. Implementar a pontuação do casamento de itens**
  - **Atende:** CA-11 (RF-06, RN-04, RN-10)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** A regra de casamento do legado ignora apelidos e está presa ao repositório.
  - **Onde:** `apps/api/src/modules/inventory/domain/product-matching.ts` (novo).
  - **Fix:** Portar normalização e pontuação como funções puras, na ordem: nome idêntico, apelido idêntico e pontuação parcial sobre nomes e apelidos. Definir os critérios da etapa por trigramas (4 ou mais caracteres, semelhança mínima de 0,6).
  - **Precedente:** `legacy/api/src/services/ProductMatcherService.js`, linhas 3–49.
  - **Conceito:** DDD (serviço de domínio) — `04-arquitetura.md` §7
  - **Aceite:** A precedência de RN-10 é respeitada sem acesso a banco.
  - **Validação:** unit
  - **Teste:** `domain/product-matching.spec.ts` (criar) + cenários:
    1. Dado um nome idêntico e um apelido idêntico em produtos diferentes então vence o nome.
    2. Dado um apelido idêntico e um nome parcial então vence o apelido.
    3. Dado "1kg de arroz" então o produto "Arroz" é encontrado.
  - **Done:** Funções puras de casamento em `domain/product-matching.ts`.
  - **Resultado:** pass — `vitest run product-matching` (4/4). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** `createMatcher` é um serviço de domínio: a regra envolve vários produtos e não pertence a nenhum agregado. Ser pura permite testar a precedência sem banco.

## Persistência e catálogo

- [x] **EI-111. Persistir entradas no Postgres**
  - **Atende:** CA-09, CA-12, CA-13, CA-14, CA-17 (RF-04, RN-02, RF-07, RN-03, RF-08, RN-04, RN-11, RF-09, RNF-05, RNF-06)
  - **Camada:** api
  - **Depende de:** EI-109
  - **Problema:** O agregado `Intake` ainda não tem persistência.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/intake-repository.ts` e `apps/api/src/modules/inventory/adapters/out/persistence/prisma-intake-repository.ts` (novos).
  - **Fix:** Definir `IntakeRepository` e implementar criação, busca, busca com `FOR UPDATE`, gravação, cancelamento em massa e listagem por cursor `(updated_at, id)`, sempre filtrando por `user_id`. Inserir os itens num único comando, contar só os itens da página, guardar `storeName` em `raw_payload` sem perder as outras chaves e não tocar em `media_url`.
  - **Precedente:** `legacy/api/src/repositories/StockIntakeRepository.js`; `prisma-stock-ledger.ts`.
  - **Conceito:** Hexagonal — `04-arquitetura.md` §4; N+1 — `07-banco-de-dados.md` §4
  - **Aceite:** Entradas são gravadas e lidas sem perda, isoladas por pessoa e com número fixo de consultas.
  - **Validação:** integration
  - **Teste:** `adapters/out/persistence/prisma-intake-repository.int.spec.ts` (criar) + cenários:
    1. Dado 25 rascunhos com o mesmo `updated_at` quando pagino de 10 em 10 então percorro todos sem repetição.
    2. Dado uma edição e um cancelamento simultâneos então o lock os serializa.
    3. Dado 2 ou 50 itens então gravar e listar usam o mesmo número de consultas.
    4. Dado um rascunho no formato legado então ele é lido e suas chaves de `raw_payload` sobrevivem à edição.
  - **Done:** `IntakeRepository` e `PrismaIntakeRepository`, com gravação em lote, lock e paginação por cursor.
  - **Resultado:** pass — `vitest run prisma-intake-repository` (6/6). Gate: `pnpm verify` passou.
  - **Achados:** O cursor preserva os microssegundos de `updated_at`, que o trigger preenche com `NOW()`. Ele é codificado no adapter, porque `application/` não importa `shared/`.
  - **Aprendizado:** O caso de uso só conhece `IntakeRepository`. Um único `INSERT ... jsonb_to_recordset` grava todos os itens, e a contagem roda só sobre a página, então o número de consultas não cresce com os itens.

- [x] **EI-112. Ligar o estoque ao catálogo e casar itens em lote**
  - **Atende:** CA-11, CA-13, CA-17 (RF-06, RN-04, RN-10, RF-08, RN-11, RNF-05, RNF-06)
  - **Camada:** api
  - **Depende de:** EI-110
  - **Problema:** `inventory` não consulta produtos nem apelidos, e a busca por semelhança do catálogo atende um texto por vez.
  - **Onde:** `apps/api/src/modules/catalog/catalog-directory.service.ts` e `product.repository.ts` (alterar); `apps/api/src/modules/inventory/application/ports/product-catalog.ts`, `product-matcher.ts` e `apps/api/src/modules/inventory/adapters/out/catalog/` (novos).
  - **Fix:** Adicionar `listForMatching(scope)` e `findSimilarMany(scope, texts)` ao serviço público. Implementar `ProductCatalog` (busca por ids e dicas de nomes) e `CatalogProductMatcher`, que aplica o domínio e faz uma única consulta por trigramas para os itens restantes.
  - **Precedente:** `apps/api/src/modules/catalog/product.repository.ts`, linhas 126–146.
  - **Conceito:** N+1 — `07-banco-de-dados.md` §4; Strategy, Factory e Adapter — `04-arquitetura.md` §7
  - **Aceite:** Apelidos e erros de digitação são reconhecidos, só no escopo e com número fixo de consultas.
  - **Validação:** integration
  - **Teste:** `apps/api/test/catalog-directory.int.spec.ts` (estender) e `apps/api/test/inventory-matching.int.spec.ts` (criar) + cenários:
    1. Dado "Sabonete" com apelido "barra de banho" então "barra de banho" e "sabonette" são ligados a ele.
    2. Dado um produto igual em outra casa então ele não é usado.
    3. Dado 2 ou 50 itens sem correspondência direta então o número de consultas é o mesmo.
  - **Done:** `listForMatching` e `findSimilarMany` no catálogo; `CatalogAdapter` e `CatalogProductMatcher` no estoque.
  - **Resultado:** pass — `vitest run inventory-matching` (3/3) e `catalog-directory` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** A busca em lote compara o texto inteiro (`similarity`), sem acentos. `word_similarity`, usada na busca do catálogo, daria nota 1 a qualquer trecho contido, e contenção já é tratada na etapa anterior.
  - **Aprendizado:** `CatalogAdapter` traduz o serviço público do catálogo para a porta `ProductCatalog`. O casamento faz no máximo duas consultas: uma carrega os candidatos e outra resolve por trigramas todos os itens restantes.

## Manutenção de rascunhos

- [x] **EI-113. Implementar criação manual, consulta, edição e cancelamento**
  - **Atende:** CA-09, CA-12, CA-13, CA-14 (RF-04, RN-02, RF-07, RN-03, RF-08, RN-04, RN-11, RF-09)
  - **Camada:** api
  - **Depende de:** EI-111, EI-112
  - **Problema:** Faltam os casos de uso que mantêm os rascunhos.
  - **Onde:** `apps/api/src/modules/inventory/application/use-cases/` (novos: `create-manual-intake.ts`, `list-intakes.ts`, `get-intake.ts`, `update-intake.ts`, `cancel-intake.ts`, `clear-intake-drafts.ts`); `apps/api/src/modules/inventory/application/ports/inventory-logger.ts` e `apps/api/src/modules/inventory/adapters/out/pino-inventory-logger.ts` (novos); `apps/api/test/inventory-fakes.ts` (alterar).
  - **Fix:** Criar os casos de uso sem decorators. Editar e cancelar travam o rascunho antes de conferir o estado; produtos ligados são validados no escopo em lote. Emitir `inventory.intake_drafted` por `InventoryLogger`.
  - **Precedente:** `legacy/api/src/services/IntakeService.js`, linhas 240–296.
  - **Conceito:** Hexagonal — `04-arquitetura.md` §4
  - **Aceite:** Os seis casos de uso rodam com adapters em memória e respeitam dono, escopo e estado.
  - **Validação:** unit
  - **Teste:** `application/use-cases/intake-drafts.spec.ts` (criar) + cenários:
    1. Dado um rascunho de outra pessoa então ele não é encontrado.
    2. Dado um produto fora do escopo quando edito então é recusado.
    3. Dado três rascunhos quando cancelo um e limpo os demais então `cleared` é 2.
  - **Done:** Seis casos de uso de manutenção de rascunhos, `InventoryLogger` e dublês em memória.
  - **Resultado:** pass — `vitest run intake-drafts` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Os casos de uso são classes comuns que recebem portas pelo construtor. Os mesmos cenários rodam em memória, e só `inventory.module.ts` sabe que em produção há Postgres e pino.

- [x] **EI-114. Migrar as rotas de manutenção de rascunhos**
  - **Atende:** CA-09, CA-12, CA-13, CA-14, CA-17, CA-18 (RF-04, RN-02, RF-07, RN-03, RF-08, RN-04, RN-11, RF-09, RNF-05, RNF-06, RF-11, RN-01)
  - **Camada:** api
  - **Depende de:** EI-107, EI-113
  - **Problema:** Listar, ver, editar e cancelar entradas continuam no legado, e não existe criação manual.
  - **Onde:** `apps/api/src/modules/inventory/inventory.module.ts` e `apps/api/src/modules/inventory/adapters/in/http/` (novos: `intakes.controller.ts`, `intake.mapper.ts`, `inventory-errors.ts`); `apps/api/src/app.module.ts`, `legacy/api/src/routes/intakeRoutes.js`, `legacy/api/src/controllers/IntakeController.js` e `legacy/api/src/docs/paths.js` (alterar).
  - **Fix:** Montar `InventoryModule` importando `InventoryLedgerModule` e a mesma instância de `CatalogModule`. Expor as seis rotas com `@Scoped()`, mapear os erros no `DomainErrorRegistry` (`400` para status inválido e entrada fora de rascunho, `404` para id malformado) e retirar do legado as rotas substituídas. Antes da troca, conferir que as entradas de produção passam pelo contrato.
  - **Precedente:** `apps/api/src/modules/catalog/products.controller.ts`; EI-092.
  - **Conceito:** Segurança e rate limit — `06-api-rest.md` §8; Paginação — `06-api-rest.md` §6
  - **Aceite:** As seis rotas vêm do Nest e um rascunho criado aqui é confirmado pela rota legada.
  - **Validação:** contract
  - **Teste:** `apps/api/test/intakes.int.spec.ts` (criar) + cenários:
    1. Dado um rascunho manual então recebo `201` e o saldo não muda.
    2. Dado a entrada de outra pessoa da mesma casa então recebo `404`.
    3. Dado uma entrada confirmada quando edito então recebo `400`.
    4. Dado um rascunho criado no Nest quando confirmo então o legado responde `200`.
  - **Done:** `InventoryModule` com as seis rotas de manutenção; as rotas equivalentes saíram do legado.
  - **Resultado:** pass — `vitest run test/intakes` (7/7). As 3 entradas e os 59 itens de produção passaram pelo repositório, pelo mapper e pelo contrato. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Toda consulta filtra por `user_id`, então a entrada de outra pessoa da casa é indistinguível de uma inexistente. O cursor `(updated_at, id)` mantém a paginação estável mesmo com empates.

## Entrada por texto

- [x] **EI-115. Portar o leitor heurístico de texto**
  - **Atende:** CA-01, CA-02 (RF-01, RN-02, RN-05)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** O leitor de texto sem IA só existe no legado.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/text-parser.ts` e `apps/api/src/modules/inventory/adapters/out/ai/` (novos: `heuristic-text-parser.ts`, `text-heuristics.ts`).
  - **Fix:** Definir `TextParser` com a intenção `add` ou `consume` e portar o leitor e a detecção de itens agrupados, mantendo as mensagens de texto sem itens.
  - **Precedente:** `legacy/api/src/services/parsers/textIntakeParser.js`.
  - **Conceito:** Strategy, Factory e Adapter — `04-arquitetura.md` §7
  - **Aceite:** Os casos de `textIntakeParser.test.mjs` produzem os mesmos resultados.
  - **Validação:** unit
  - **Teste:** `adapters/out/ai/heuristic-text-parser.spec.ts` (criar) + cenários:
    1. Dado "2kg arroz, 1 leite" então saem dois itens.
    2. Dado "dê baixa em 1 leite" com intenção `consume` então sai um item.
    3. Dado um texto sem itens então a leitura é recusada.
  - **Done:** Porta `TextParser`, `HeuristicTextParser` e heurísticas de texto.
  - **Resultado:** pass — `vitest run heuristic-text-parser` (5/5). Gate: `pnpm verify` passou.
  - **Achados:** "mililitro" e "mililitros", que o regex aceitava mas viravam `other`, agora viram `ml`.
  - **Aprendizado:** Os leitores heurístico e de IA implementam a mesma porta `TextParser`, então o caso de uso não sabe qual estratégia está em uso.

- [x] **EI-116. Ler texto com IA e recorrer ao heurístico**
  - **Atende:** CA-02, CA-16 (RF-01, RN-05, RNF-02, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-108, EI-113, EI-115
  - **Problema:** Falta o cliente de IA com prazo explícito e o retorno ao leitor heurístico.
  - **Onde:** `apps/api/src/modules/inventory/adapters/out/ai/` (novos: `ai-client.ts`, `ai-prompts.ts`, `parsed-items.ts`, `gemini-text-parser.ts`, `fallback-text-parser.ts`).
  - **Fix:** Chamar o endpoint compatível com OpenAI por `fetch`, com prazo de 20 s e os prompts do legado. Normalizar e validar a resposta com Zod. `FallbackTextParser` usa o heurístico em falha, resposta vazia ou itens agrupados e registra `inventory.parse_fallback` só com o motivo.
  - **Precedente:** `legacy/api/src/services/AiParseService.js`, linhas 36–226.
  - **Conceito:** Decorator — `04-arquitetura.md` §7
  - **Aceite:** A IA é preferida quando responde bem, e qualquer falha leva ao heurístico sem expor o conteúdo.
  - **Validação:** unit
  - **Teste:** `adapters/out/ai/fallback-text-parser.spec.ts` e `gemini-text-parser.spec.ts` (criar) + cenários:
    1. Dado uma resposta válida da IA então `parser` é `gemini`.
    2. Dado uma IA que agrupa vários itens ou falha então `parser` é `heuristic`.
    3. Dado uma IA que não responde então a chamada é interrompida no prazo.
  - **Done:** `AiClient` sobre `fetch`, validação com Zod, `GeminiTextParser` e `FallbackTextParser`.
  - **Resultado:** pass — `vitest run gemini-text-parser fallback-text-parser` (10/10). Gate: `pnpm verify` passou.
  - **Achados:** Não há as novas tentativas automáticas do SDK da OpenAI: uma falha leva direto ao heurístico, dentro do prazo de 20 s.
  - **Aprendizado:** `FallbackTextParser` decora outro `TextParser` com a mesma interface. O retorno ao heurístico e o log ficam fora dos dois leitores.

- [x] **EI-117. Criar o limite diário de interpretações**
  - **Atende:** CA-05 (RN-07)
  - **Camada:** api
  - **Depende de:** EI-108
  - **Problema:** O limite diário de IA só existe como middleware do legado.
  - **Onde:** `apps/api/src/shared/rate-limit/` (novos: `daily-rate-limiter.ts`, `rate-limit.guard.ts`, `rate-limit.module.ts`).
  - **Fix:** Implementar o contador em memória por pessoa, tipo e dia em `America/Sao_Paulo`, desligado com limite 0, e um guard parametrizável pelo tipo. Manter mensagem, `details` e headers do legado.
  - **Precedente:** `legacy/api/src/services/AiRateLimitService.js` e `legacy/api/src/middlewares/aiRateLimit.js`.
  - **Conceito:** Segurança e rate limit — `06-api-rest.md` §8
  - **Aceite:** O guard consome a cota antes da validação e responde `429` ao esgotá-la.
  - **Validação:** unit
  - **Teste:** `apps/api/src/shared/rate-limit/rate-limit.spec.ts` (criar) + cenários:
    1. Dado o limite esgotado então recebo `429` com `ai_daily_limit` e `Retry-After`.
    2. Dado a virada do dia então a cota é renovada.
    3. Dado limite 0 então nada é contado.
  - **Done:** `DailyRateLimiter` e o decorator `@DailyLimit()` em `shared/rate-limit`.
  - **Resultado:** pass — `vitest run rate-limit` (3/3). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** No Nest, guards rodam antes dos pipes e interceptors, então a cota é consumida antes da validação do corpo, como no legado.

- [x] **EI-118. Migrar a entrada por texto**
  - **Atende:** CA-01, CA-02, CA-05, CA-11, CA-16, CA-17, CA-18 (RF-01, RN-02, RN-05, RN-07, RF-06, RN-04, RN-10, RNF-02, RNF-04, RNF-05, RNF-06, RF-11, RN-01)
  - **Camada:** api
  - **Depende de:** EI-114, EI-116, EI-117
  - **Problema:** `POST /api/intakes/parse-text` continua no legado.
  - **Onde:** `apps/api/src/modules/inventory/application/use-cases/parse-intake-text.ts` e `apps/api/src/modules/inventory/application/intake-drafter.ts` (novos); `inventory.module.ts`, `intakes.controller.ts` e as rotas legadas (alterar).
  - **Fix:** Criar um colaborador comum que casa os itens, monta o rascunho com as chaves legadas de `raw_payload` e grava numa transação curta. `ParseIntakeText` interpreta fora de transação e aceita a origem `natural_language` ou `chat`. Expor a rota com o guard de limite e retirá-la do legado.
  - **Precedente:** `legacy/api/src/services/IntakeService.js`, linhas 55–83.
  - **Conceito:** Hexagonal — `04-arquitetura.md` §4
  - **Aceite:** A rota vem do Nest, respeita o limite e não altera o saldo.
  - **Validação:** contract
  - **Teste:** `application/use-cases/parse-intake-text.spec.ts` e `apps/api/test/intake-text.int.spec.ts` (criar) + cenários:
    1. Dado a API sem IA quando envio "2kg arroz, 1 leite" então recebo `201` com `parser` igual a `heuristic`.
    2. Dado o limite esgotado então recebo `429`, mesmo com corpo inválido.
    3. Dado uma leitura com 201 itens então recebo `422`.
  - **Done:** `IntakeDrafter`, `ParseIntakeText` e `POST /api/intakes/parse-text` no Nest.
  - **Resultado:** pass — `vitest run parse-intake-text` (3/3) e `intake-text` (4/4). Gate: `pnpm verify` passou.
  - **Achados:** Nomes lidos pelo heurístico são cortados em 200 caracteres, limite da coluna.
  - **Aprendizado:** A leitura acontece fora da unidade de trabalho; só a gravação abre transação. `IntakeDrafter` concentra o trecho comum às três origens.

- [x] **EI-119. Ligar o assistente legado ao estoque**
  - **Atende:** CA-10 (RF-05, RN-07)
  - **Camada:** api
  - **Depende de:** EI-118
  - **Problema:** O assistente cria rascunhos de compra pelo `IntakeService` legado.
  - **Onde:** `apps/api/src/modules/inventory/adapters/in/intake-drafts.facade.ts` e `apps/api/src/legacy-bridge/intake-drafts.ts` (novos); `legacy-app.ts`, `server.ts`, `legacy/api/src/embedded.js`, `embedded.d.ts` e `legacy/api/src/services/ChatToolsService.js`, linha 227 (alterar).
  - **Fix:** A fachada resolve o escopo da pessoa e devolve o detalhe no formato de antes. Na subida do processo único, a ponte registra a função no legado e converte erros de negócio em `AppError` (ADR-0025).
  - **Precedente:** `apps/api/src/legacy-bridge/legacy-app.ts`.
  - **Conceito:** Strangler Fig — Martin Fowler, "StranglerFigApplication"
  - **Aceite:** Propostas do assistente passam por `inventory` sem consumir o limite de interpretações.
  - **Validação:** contract
  - **Teste:** `apps/api/test/intake-chat.int.spec.ts` (criar) e `legacy/api/tests/proposeIntake.test.mjs` (adaptar) + cenários:
    1. Dado uma proposta do assistente então surge um rascunho `chat` criado por `inventory`, com a cota intacta.
    2. Dado um texto sem itens então o assistente recebe o erro de negócio como antes.
  - **Done:** `IntakeDraftsFacade` e ponte registrada no legado na subida do processo único.
  - **Resultado:** pass — `vitest run intake-chat` (2/2) e `proposeIntake.test.mjs`. Gate: `pnpm verify` passou.
  - **Achados:** A função fica em `legacy/api/src/services/IntakeDraftsBridge.js`, porque `ChatToolsService` não pode importar `embedded.js` sem ciclo. Falhas inesperadas chegam ao legado com mensagem genérica.
  - **Aprendizado:** A ponte inverte a direção usual do Strangler Fig: o legado passa a chamar o módulo novo, o que permite apagar a implementação antiga antes de migrar o assistente.

## Entrada por foto

- [x] **EI-120. Ler a foto do cupom com IA**
  - **Atende:** CA-03, CA-04, CA-16 (RF-02, RN-06, RNF-01, RNF-02, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-116
  - **Problema:** A leitura de imagem só existe no legado.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/receipt-parser.ts` e `apps/api/src/modules/inventory/adapters/out/ai/` (novos: `gemini-receipt-parser.ts`, `unavailable-receipt-parser.ts`).
  - **Fix:** Implementar a leitura com prazo de 60 s, o prompt e o mapeamento de falhas do legado, sem `details.cause`. Sem chave, `UnavailableReceiptParser` responde indisponível. Registrar `inventory.receipt_failed` só com o código.
  - **Precedente:** `legacy/api/src/services/AiParseService.js`, linhas 132–158 e 231–352.
  - **Conceito:** Strategy, Factory e Adapter — `04-arquitetura.md` §7
  - **Aceite:** Cada falha da IA mantém o status, a mensagem e o código do legado.
  - **Validação:** unit
  - **Teste:** `adapters/out/ai/gemini-receipt-parser.spec.ts` (criar) + cenários:
    1. Dado uma resposta válida então saem loja e itens com `parser` igual a `vision`.
    2. Dado `401`, `429` ou prazo esgotado na IA então o erro corresponde a `503`, `429` ou `504`.
  - **Done:** Porta `ReceiptParser`, `GeminiReceiptParser` e `UnavailableReceiptParser`.
  - **Resultado:** pass — `vitest run gemini-receipt-parser` (12/12). Gate: `pnpm verify` passou.
  - **Achados:** As falhas que o legado devolvia sem `details.code` continuam sem ele; o código interno aparece só no log.
  - **Aprendizado:** `UnavailableReceiptParser` cumpre a mesma porta quando não há chave, então o caso de uso não precisa perguntar se a IA existe.

- [x] **EI-121. Migrar a entrada por foto**
  - **Atende:** CA-03, CA-04, CA-05, CA-16, CA-18 (RF-02, RN-06, RNF-01, RN-07, RNF-02, RNF-04, RF-11, RN-01)
  - **Camada:** api
  - **Depende de:** EI-118, EI-120
  - **Problema:** `POST /api/intakes/parse-image` continua no legado.
  - **Onde:** `apps/api/src/modules/inventory/application/use-cases/parse-receipt-photo.ts` e `apps/api/src/modules/inventory/adapters/in/http/receipt-upload.ts` (novos); `apps/api/package.json`, `inventory.module.ts`, `intakes.controller.ts`, `apps/api/test/single-process.ts` e as rotas legadas (alterar); `legacy/api/src/middlewares/uploadReceipt.js` e `config/storage.js` (remover).
  - **Fix:** Adicionar `multer` com armazenamento em memória e traduzir seus erros. Aplicar o guard de limite antes do upload e documentar o multipart no OpenAPI. Guardar só tipo, nome e tamanho da imagem. Redirecionar os testes de upload do processo único para a porta `ReceiptParser`.
  - **Precedente:** `legacy/api/src/middlewares/uploadReceipt.js`; `legacy/api/src/services/IntakeService.js`, linhas 93–132.
  - **Conceito:** Hexagonal — `04-arquitetura.md` §4
  - **Aceite:** A foto gera rascunho sem gravar arquivo, e os erros de upload mantêm status e mensagens.
  - **Validação:** contract
  - **Teste:** `apps/api/test/intake-photo.int.spec.ts` (criar) e `apps/api/test/single-process.int.spec.ts` (adaptar, linhas 143–188) + cenários:
    1. Dado uma imagem válida então recebo `201` e nenhum arquivo é gravado.
    2. Dado imagem ausente, tipo inválido, excesso de tamanho ou IA ausente então recebo `400`, `400`, `413` e `503`.
    3. Dado o limite esgotado por leituras de texto então a foto recebe `429`.
  - **Done:** `ParseReceiptPhoto`, upload em memória com `multer` e `POST /api/intakes/parse-image` no Nest.
  - **Resultado:** pass — `vitest run intake-photo` (4/4) e `single-process` (19/19). Gate: `pnpm verify` passou.
  - **Achados:** Um multipart malformado, que no legado virava `500`, agora responde `400` com "Falha no upload".
  - **Aprendizado:** O upload é detalhe do adapter HTTP. O caso de uso recebe só bytes e tipo, e o teste de integração troca o leitor pela porta `RECEIPT_PARSER`.

## Entrada por nota fiscal

- [x] **EI-122. Restringir os acessos aos portais de notas**
  - **Atende:** CA-07, CA-08, CA-16 (RF-03, RN-08, RN-09, RNF-03, RNF-02, RNF-04)
  - **Camada:** api
  - **Depende de:** —
  - **Problema:** O leitor legado aceita endereços que só contêm o nome do portal e segue redirecionamentos sem conferência.
  - **Onde:** `apps/api/src/modules/inventory/adapters/out/nf/portal-client.ts` (novo).
  - **Fix:** Criar um cliente HTTP que confere protocolo, domínio e porta contra a lista da UF a cada salto, com até 5 redirecionamentos, 5 MB por resposta, prazo de 20 s e os cookies e o `POST` usados pelo portal da BA.
  - **Precedente:** `legacy/api/src/services/nf/portalHelpers.js`, linhas 8–97.
  - **Conceito:** Segurança e rate limit — `06-api-rest.md` §8
  - **Aceite:** Nenhuma requisição sai para um destino fora da lista da UF.
  - **Validação:** unit
  - **Teste:** `adapters/out/nf/portal-client.spec.ts` (criar) + cenários:
    1. Dado o nome do portal só no caminho ou na query então o acesso é recusado.
    2. Dado um redirecionamento para outro domínio então o segundo salto não acontece.
    3. Dado uma resposta acima de 5 MB ou lenta demais então a leitura falha.
  - **Done:** `PortalClient` com lista de domínios por UF, redirecionamentos manuais e limites de tamanho e tempo.
  - **Resultado:** pass — `vitest run portal-client` (12/12). Gate: `pnpm verify` passou.
  - **Achados:** Os cookies de cada redirecionamento passam a ser guardados; o `fetch` automático do legado os perdia.
  - **Aprendizado:** Comparar o `hostname` já interpretado por `URL` impede truques com o nome do portal no caminho ou na query. Conferir cada salto fecha o mesmo caminho por redirecionamento.

- [x] **EI-123. Portar a leitura do HTML e os leitores por UF**
  - **Atende:** CA-06, CA-07, CA-08 (RF-03, RN-08, RN-09, RNF-03)
  - **Camada:** api
  - **Depende de:** EI-122
  - **Problema:** Os cinco leitores de notas só existem no legado e geram unidades inválidas.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/nf-collector.ts` e `apps/api/src/modules/inventory/adapters/out/nf/` (novos: `nf-html-parser.ts`, `portal-page.ts` e um arquivo por UF); `apps/api/package.json` (alterar).
  - **Fix:** Adicionar `cheerio` e portar a leitura do HTML, mapeando `PCT` e `CX` para `pack` e `box`. Implementar `SpNfCollector`, `MgNfCollector`, `BaNfCollector`, `RjNfCollector` e `PrNfCollector` sobre o cliente restrito, inclusive para iframes e formulários. Um QR com endereço fora da lista usa o endereço padrão da UF. Criar uma página de exemplo por UF.
  - **Precedente:** `legacy/api/src/services/nf/collectors.js`, `nfHtmlParser.js` e `portalHelpers.js`, linhas 99–227.
  - **Conceito:** Strategy, Factory e Adapter — `04-arquitetura.md` §7
  - **Aceite:** Cada UF lê sua página de exemplo e mantém os códigos de erro do legado.
  - **Validação:** unit
  - **Teste:** `adapters/out/nf/nf-collectors.spec.ts` com exemplos em `apps/api/test/fixtures/nf/` (criar) + cenários:
    1. Dado a página de cada UF então saem loja e itens.
    2. Dado itens em "PCT" e "CX" então saem `pack` e `box`.
    3. Dado captcha ou uma chave da BA sem QR então o erro sugere a foto.
  - **Done:** Leitura do HTML e os cinco leitores por UF, com páginas de exemplo.
  - **Resultado:** pass — `vitest run nf-collectors` (15/15). Gate: `pnpm verify` passou.
  - **Achados:** As páginas de exemplo são sintéticas, montadas com a marcação que o legado reconhecia. Na Bahia, um QR com endereço fora da lista recebe `nf_ba_qr_required`, porque só a chave não basta.
  - **Aprendizado:** Cada UF é uma estratégia `NfCollector`. `PortalCollector` reúne o fluxo comum, e `BaNfCollector` implementa a mesma interface com um fluxo próprio.

- [x] **EI-124. Escolher o leitor pela UF e registrar as tentativas**
  - **Atende:** CA-06, CA-07, CA-15 (RF-03, RN-08, RN-09, RF-10)
  - **Camada:** api
  - **Depende de:** EI-108, EI-123
  - **Problema:** Faltam a escolha do leitor e o registro das tentativas.
  - **Onde:** `apps/api/src/modules/inventory/application/ports/nf-collector-registry.ts` e `nf-collector-log.ts`; `apps/api/src/modules/inventory/adapters/out/nf/nf-collector-factory.ts` e `mock-nf-collector.ts`; `apps/api/src/modules/inventory/adapters/out/persistence/prisma-nf-collector-log.ts` (novos).
  - **Fix:** `NfCollectorFactory` recebe os leitores registrados, aplica `NF_PRIORITY_STATES` e `NF_MOCK_COLLECTOR` e informa a cobertura. `PrismaNfCollectorLog` grava tentativas e resume por UF apenas as da própria pessoa.
  - **Precedente:** `legacy/api/src/services/nf/NfCollectorFactory.js`, linhas 14–53; `legacy/api/src/services/nf/nfCoverage.js`.
  - **Conceito:** Strategy, Factory e Adapter — `04-arquitetura.md` §7; Aberto/fechado — `04-arquitetura.md` §2
  - **Aceite:** Uma UF nova entra só pelo registro de outro leitor, e o resumo é individual.
  - **Validação:** integration
  - **Teste:** `adapters/out/nf/nf-collector-factory.spec.ts` e `adapters/out/persistence/prisma-nf-collector-log.int.spec.ts` (criar) + cenários:
    1. Dado um leitor adicional registrado então a factory o encontra sem alteração.
    2. Dado tentativas de duas pessoas então o resumo conta só as de quem consulta.
  - **Done:** `NfCollectorFactory`, `MockNfCollector` e `PrismaNfCollectorLog`.
  - **Resultado:** pass — `vitest run nf-collector-factory` (4/4) e `prisma-nf-collector-log` (1/1). Gate: `pnpm verify` passou.
  - **Achados:** Os dados de cobertura vêm do próprio leitor, então não há uma segunda lista para manter.
  - **Aprendizado:** A factory recebe os leitores prontos. Uma UF nova é um adapter registrado, sem alterar a factory nem o caso de uso.

- [x] **EI-125. Implementar a entrada por nota fiscal**
  - **Atende:** CA-06, CA-07, CA-16, CA-17 (RF-03, RN-08, RN-09, RNF-02, RNF-04, RNF-05, RNF-06)
  - **Camada:** api
  - **Depende de:** EI-109, EI-118, EI-124
  - **Problema:** Falta o caso de uso que transforma uma nota em rascunho.
  - **Onde:** `apps/api/src/modules/inventory/application/use-cases/parse-nf-qr.ts` (novo); `apps/api/test/inventory-fakes.ts` (alterar).
  - **Fix:** Validar a chave, consultar o leitor fora de transação, registrar a tentativa sem deixar uma falha de registro derrubar a leitura e criar o rascunho `nf_qr`. Manter status e `details` do legado, exceto `cause`. Emitir `inventory.nf_collected`.
  - **Precedente:** `legacy/api/src/services/IntakeService.js`, linhas 142–238; `legacy/api/src/services/nf/NfCollectorFactory.js`, linhas 55–150.
  - **Conceito:** Hexagonal — `04-arquitetura.md` §4
  - **Aceite:** Sucesso e falhas seguem o comportamento do legado e cada tentativa de leitura é registrada.
  - **Validação:** unit
  - **Teste:** `application/use-cases/parse-nf-qr.spec.ts` (criar) + cenários:
    1. Dado uma chave válida então surge um rascunho `nf_qr` com a UF da chave.
    2. Dado UF sem suporte, portal fora do ar ou nota sem itens então o erro traz `code` e `fallback` e a tentativa é registrada.
  - **Done:** `ParseNfQr`, com registro de tentativas e evento `inventory.nf_collected`.
  - **Resultado:** pass — `vitest run parse-nf-qr` (7/7). Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** A orquestração que vivia na factory legada passou para o caso de uso. A factory só escolhe o leitor, e o registro de tentativas é outra porta.

- [x] **EI-126. Migrar as rotas de nota fiscal e remover o `IntakeService`**
  - **Atende:** CA-05, CA-06, CA-07, CA-08, CA-15, CA-18 (RN-07, RF-03, RN-08, RN-09, RNF-03, RF-10, RF-11, RN-01)
  - **Camada:** api
  - **Depende de:** EI-119, EI-121, EI-125
  - **Problema:** As rotas de nota fiscal são as últimas desta spec no legado.
  - **Onde:** `apps/api/src/modules/inventory/adapters/in/http/nf.controller.ts` e casos de uso de cobertura e resumo (novos); `inventory.module.ts`, `intakes.controller.ts`, `legacy/api/src/routes/`, `IntakeController.js`, `intakeSchemas.js`, `docs/paths.js` e `tools/smoke-image.mjs`, linha 149 (alterar); `IntakeService.js`, `nfRoutes.js`, `services/nf/`, `NfCollectorLogRepository.js`, `nfUrlParser.test.mjs` e `nfCollectors.test.mjs` (remover).
  - **Fix:** Expor `parse-nf-qr` sem limite diário, `/api/nf/coverage` pública e `/api/nf/collector-stats` autenticada. Deixar no legado só `confirm` e trocar a rota usada para provar o legado em `single-process.int.spec.ts` e `smoke-image.mjs` por `/api-docs.json`.
  - **Precedente:** EI-090; `apps/api/src/modules/catalog/reference.controller.ts`.
  - **Conceito:** Strangler Fig — Martin Fowler, "StranglerFigApplication"
  - **Aceite:** As onze rotas vêm do Nest, constam no OpenAPI e o legado mantém apenas `confirm`.
  - **Validação:** contract
  - **Teste:** `apps/api/test/intake-nf.int.spec.ts` (criar), `single-process.int.spec.ts` (adaptar, linhas 203–208) e `pnpm test:e2e` + cenários:
    1. Dado cada uma das cinco UFs com portal simulado então recebo `201` com origem `nf_qr`.
    2. Dado o limite de IA esgotado então a leitura de nota continua permitida.
    3. Dado uma chamada sem login então a cobertura responde `200`.
    4. Dado cada rota da spec então `upstream` é `nest` e a resposta obedece ao contrato.
  - **Done:** Rotas de nota fiscal no Nest e remoção de `IntakeService` e `services/nf/`; o legado mantém só `confirm`.
  - **Resultado:** pass — `vitest run intake-nf` (10/10) e `pnpm test:e2e`. Gate: `pnpm verify` passou.
  - **Achados:** —
  - **Aprendizado:** Com a última rota migrada e o assistente já usando a ponte, o código legado pôde ser apagado de uma vez.

## Validação e fechamento

- [x] **EI-127. Comprovar que os logs não expõem o conteúdo**
  - **Atende:** CA-16 (RNF-02, RNF-04)
  - **Camada:** api
  - **Depende de:** EI-126
  - **Problema:** Os testes isolados não cobrem o que o filtro de erros e o log de requisição registram.
  - **Onde:** `apps/api/test/intake-logs.int.spec.ts` (criar).
  - **Fix:** Exercitar texto, foto e nota com sucesso e falha no processo único e procurar o conteúdo nos logs. Garantir que erros `5xx`, registrados pelo filtro global, não carreguem mensagens externas.
  - **Precedente:** `apps/api/test/account-logs.int.spec.ts`.
  - **Conceito:** Logs estruturados — `08-observabilidade.md` §2
  - **Aceite:** Os quatro eventos aparecem e nenhum conteúdo enviado é registrado.
  - **Validação:** integration
  - **Teste:** `apps/api/test/intake-logs.int.spec.ts` (criar) + cenários:
    1. Dado leituras com sucesso e com falha então os logs não contêm imagem, texto, itens, chave nem URL.
  - **Done:** `apps/api/test/intake-logs.int.spec.ts`, cobrindo sucesso e falha de texto, foto e nota no processo único.
  - **Resultado:** pass — `vitest run intake-logs` (1/1) e `pnpm test:e2e`. Gate: `pnpm verify` passou.
  - **Achados:** A mensagem do portal da Bahia e os `details` de `NfCollectionError` ficam em campos privados, porque o filtro global serializa os erros `5xx`.
  - **Aprendizado:** Qualquer campo público de um erro `5xx` pode ir para o log. Campos privados mantêm os dados disponíveis para a resposta sem expô-los na serialização.

- [x] **EI-128. Validar o fluxo de entrada no web local**
  - **Atende:** CA-19 (RN-01)
  - **Camada:** api
  - **Depende de:** EI-127
  - **Problema:** Falta provar que o web legado funciona sem mudanças.
  - **Onde:** Web em `localhost:5173` com `pnpm dev`.
  - **Fix:** Subir a API com `NF_MOCK_COLLECTOR=true` e `AI_BASE_URL` apontando para um servidor de IA simulado temporário. Percorrer `/entrada`, `/entrada?mode=photo` e `/entrada?mode=qr`.
  - **Precedente:** EI-094.
  - **Conceito:** —
  - **Aceite:** Tudo funciona sem alterações em `apps/web`.
  - **Validação:** browser
  - **Teste:** Roteiro no navegador:
    1. Dado o web local quando crio entradas por texto, foto e nota então o preview abre em cada caso.
    2. Dado um rascunho quando edito, salvo, cancelo e limpo os demais então cada ação funciona.
    3. Dado um rascunho revisado quando confirmo então o estoque é atualizado.
  - **Done:** Fluxo de entrada percorrido no web local, sem alterações em `apps/web`.
  - **Resultado:** pass — No navegador: o preview abriu para texto, foto e nota; editar, salvar, cancelar e limpar rascunhos funcionaram; a confirmação atualizou o estoque. Gate: `pnpm verify` passou.
  - **Achados:** A leitura de QR só aceita câmera, então a decodificação foi simulada na página e o restante do fluxo passou pelo web real. Os logs mostram as rotas migradas em `nest` e `confirm` em `legacy`.
  - **Aprendizado:** —

- [x] **EI-129. Documentar a migração dos rascunhos de entrada**
  - **Atende:** CA-18, CA-19 (RF-11, RN-01)
  - **Camada:** api
  - **Depende de:** EI-128
  - **Problema:** A documentação precisa refletir as rotas migradas.
  - **Onde:** `docs/00-status-atual.md`, `docs/02-arquitetura.md`, `docs/04-ambientes-e-deploy.md`, `docs/specs/README.md`, `apps/api/README.md` e `spec.md` (alterar).
  - **Fix:** Registrar as rotas de `inventory`, a ponte do assistente e as variáveis lidas pela API; marcar a spec como concluída.
  - **Precedente:** EI-106.
  - **Conceito:** —
  - **Aceite:** Docs atualizados.
  - **Validação:** manual
  - **Teste:** Leitura dos documentos:
    1. Dado os documentos então citam as rotas de entrada em `inventory` e a confirmação ainda no legado.
  - **Done:** Documentação atualizada e spec 009 concluída.
  - **Resultado:** pass — `docs/00-status-atual.md`, `docs/02-arquitetura.md` e `apps/api/README.md` citam as rotas de entrada em `inventory` e a confirmação no legado; `docs/04-ambientes-e-deploy.md` descreve as variáveis lidas pela API. Gate: `pnpm verify` passou.
  - **Achados:** A conferência com uma nota fiscal real ficou registrada como pendência que não bloqueia.
  - **Aprendizado:** —

---

## Decisões tomadas
1. **Migração em quatro trocas** — manutenção, texto, foto e nota. Cada rota sai do legado no mesmo PR em que entra no Nest, e `raw_payload` compatível mantém os dois lados funcionando no intervalo. `IntakeService` só sai na última.
2. **Leitores antes das rotas** — adapters de IA e de notas entram em PRs próprios, sem efeito em produção até serem ligados.
3. **Colaborador comum de criação** — texto, foto e nota repetem casamento, montagem e gravação; um colaborador em `application/` evita triplicar esse trecho.
4. **Criação manual sem casamento automático** — os itens informados são gravados como vieram, com `productId` validado no escopo.
5. **Edição mantém a semântica do legado** — `storeName` ausente limpa a loja, como hoje. Ids de item enviados pelo cliente e que não pertencem ao rascunho são trocados, para não colidir com itens de outra entrada.
6. **`details` além da lista do design** — campos que o legado enviava, como `kind` e `limit` do limite diário, continuam; só `cause` sai (ADR-0020).
7. **QR com endereço estranho** — em vez de acessar o endereço, o leitor monta o endereço padrão da UF a partir da chave.
8. **Testes legados** — `textIntakeParser.test.mjs` continua no legado enquanto o leitor heurístico de lá existir; os de notas saem com o código.
9. **`/api-docs.json` como prova do legado** — é a rota pública que sobra no legado e responde `200`.
10. **Conferência dos dados de produção antes da troca** — como na EI-092, as entradas existentes passam pelo repositório, pelo mapper e pelo contrato.
11. **Caminhos relativos nos testes** — partem de `apps/api/src/modules/inventory/`.

## Fora de escopo
- Confirmar a entrada e remover `media_url` — spec 011.
- Remover `ProductMatcherService` e o limite legado da baixa — spec 010.
- Novas UFs, contorno de captcha, aprendizado automático de apelidos e bloqueio de nota repetida — fora da spec.
- Limite de IA persistente e leitura assíncrona da foto — fora da spec.

## Follow-ups
- [>] **Reunir o limite diário de texto e foto da baixa no guard compartilhado** — spec 010 (origem EI-117).
- [>] **Remover a ponte do assistente para `inventory`** — Etapa 6 (origem EI-119).
