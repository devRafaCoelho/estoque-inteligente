# 009 — Design: Entrada por texto, foto e nota fiscal

## Estilo arquitetural
**Escolha:** hexagonal, sobre a base da [spec 008](../008-dominio-inventory/design.md).
**Por quê:** o mesmo fluxo de rascunho depende de três fontes externas instáveis. Com portas, o caso de uso é testado sem rede e cada leitor é trocado isoladamente.
**Por que não camadas:** o legado mostra o custo, com o cliente de IA e os portais chamados direto do serviço. **Por que não fila com processamento assíncrono:** exigiria guardar a imagem temporariamente e mudar o web; fica como opção da Etapa 9.

## Estrutura

```
apps/api/src/
├── modules/inventory/
│   ├── inventory.module.ts
│   ├── domain/                      # + nf-access-key.ts, product-matching.ts
│   ├── application/
│   │   ├── ports/
│   │   └── use-cases/               # ParseIntakeText, ParseReceiptPhoto, ParseNfQr,
│   │                                # CreateManualIntake, ListIntakes, GetIntake,
│   │                                # UpdateIntake, CancelIntake, ClearIntakeDrafts
│   └── adapters/
│       ├── in/http/                 # intakes.controller, nf.controller, upload, erros
│       ├── in/                      # + fachada de rascunhos para o assistente
│       └── out/{persistence,ai,nf,catalog}/
├── shared/rate-limit/               # limite diário em memória
└── legacy-bridge/                   # ponte do assistente
```

## Modelo de domínio
- **Agregado:** `Intake`, da spec 008.
- **Value object novo:** `NfAccessKey`, que valida tamanho, dígito verificador, UF e modelo.
- **Serviço de domínio:** a pontuação do casamento de itens, pura e testável.
- **Invariantes:** as da spec 008; rascunho com 1 a 200 itens.
- **Eventos de domínio:** nenhum novo.

## Portas e adapters

| Porta | Tipo | Adapters |
|-------|------|----------|
| `IntakeRepository` | saída | `PrismaIntakeRepository` |
| `TextParser` | saída | `FallbackTextParser`, que combina `GeminiTextParser` e `HeuristicTextParser` |
| `ReceiptParser` | saída | `GeminiReceiptParser` ou `UnavailableReceiptParser` |
| `NfCollector` | saída | `SpNfCollector`, `MgNfCollector`, `BaNfCollector`, `RjNfCollector`, `PrNfCollector`, `MockNfCollector` |
| `NfCollectorRegistry` | saída | `NfCollectorFactory` |
| `NfCollectorLog` | saída | `PrismaNfCollectorLog` |
| `ProductMatcher` | saída | `CatalogProductMatcher` |
| `ProductCatalog` | saída | adaptador sobre `CatalogDirectoryService` |
| `InventoryLogger` | saída | adaptador sobre o pino |

- `TextParser` recebe a intenção (`add` ou `consume`) e é reutilizado na spec 010.
- O `CatalogDirectoryService` ganha `listForMatching(scope)`, com produtos ativos e apelidos, e `findSimilarMany(scope, texts)`.
- O limite diário é um guard em `shared/rate-limit`, aplicado antes da validação e do upload, como no legado.

```mermaid
sequenceDiagram
  participant C as Controller
  participant U as ParseReceiptPhoto
  participant P as ReceiptParser
  participant M as ProductMatcher
  participant R as IntakeRepository
  C->>U: imagem em memória
  U->>P: interpretar (fora de transação)
  P-->>U: itens e loja
  U->>M: casar itens
  M-->>U: itens ligados
  U->>R: gravar rascunho (transação curta)
  U-->>C: Intake
```

## Contratos da API

| Método | Rota | Request | Response | Erros (RFC 9457) | Idempotente |
|--------|------|---------|----------|------------------|-------------|
| GET | `/api/intakes` | `IntakeListQuery` | `IntakeListResponse` | 400, 422 | sim |
| POST | `/api/intakes` | `IntakeCreateRequest` | `201 IntakeResponse` | 404, 422 | não |
| POST | `/api/intakes/clear-drafts` | — | `DraftClearResponse` | — | sim |
| POST | `/api/intakes/parse-text` | `IntakeParseTextRequest` | `201 IntakeResponse` | 422, 429 | não |
| POST | `/api/intakes/parse-image` | multipart `image` | `201 IntakeResponse` | 400, 413, 422, 429, 503, 504 | não |
| POST | `/api/intakes/parse-nf-qr` | `IntakeParseNfRequest` | `201 IntakeResponse` | 400, 422, 502 | não |
| GET | `/api/intakes/:id` | — | `IntakeResponse` | 404 | sim |
| PATCH | `/api/intakes/:id` | `IntakeUpdateRequest` | `IntakeResponse` | 400, 404, 422 | sim |
| POST | `/api/intakes/:id/cancel` | — | `IntakeResponse` | 400, 404 | não |
| GET | `/api/nf/coverage` | — | `NfCoverageResponse` | — | sim |
| GET | `/api/nf/collector-stats` | `NfStatsQuery` | `NfStatsResponse` | — | sim |

Schemas em `packages/contracts/src/intake.ts` e `nf.ts`. Limites seguem `intakeSchemas.js` e respostas seguem `intakeDto.js`. `POST /api/intakes/:id/confirm` continua no legado até a spec 011; o despachante distingue método e caminho.

- **Listagem:** `status` padrão `draft`, `limit` de 1 a 50 com padrão 20, ordem `(updated_at, id)` decrescente. `cursor` é opcional e `nextCursor` sempre vem na resposta.
- **Erros:** `details` mantém `code`, `reason`, `fallback`, `supported` e `stateCode`. O status `504` ganha tipo próprio em `shared/errors`.
- **Limite diário:** headers `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Kind` e `Retry-After`, como no legado.
- **Configuração:** `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_PARSE_DAILY_LIMIT`, `UPLOAD_MAX_MB`, `NF_PRIORITY_STATES` e `NF_MOCK_COLLECTOR` entram na configuração validada, com os mesmos nomes e padrões.

## Banco
- **Migrations:** nenhuma.
- **Índices:** os existentes bastam para o volume por pessoa.
- **Transações:** gravar o rascunho com os itens; editar e cancelar travam a linha do rascunho (`FOR UPDATE`) antes de verificar o estado.
- **Compatibilidade:** `raw_payload` mantém as chaves do legado (`parser`, `storeName`, `modelItems`…), para que rascunhos antigos sejam lidos e a confirmação legada funcione no intervalo. `modelItems` preserva a leitura original, base da taxa de correção da Etapa 8.
- Os itens são inseridos de uma vez, e a contagem da listagem considera só as entradas da página.

## Integrações
- **IA:** chamada HTTP com `fetch` ao endpoint compatível com OpenAI já usado, mantendo os prompts do legado. A resposta é normalizada e validada com Zod dentro do adapter.
- **Upload:** `multer` com armazenamento em memória, declarado como dependência da API. Os erros do upload são traduzidos para as mensagens do legado.
- **Notas:** o HTML continua lido com `cheerio`. O cliente HTTP confere protocolo, domínio e porta contra a lista da UF a cada salto, com no máximo 5 redirecionamentos e 5 MB por resposta. BA e PR mantêm `http`, usado pelos portais. Captcha e bloqueio continuam levando à alternativa da foto.
- **Assistente:** `legacy-bridge/` registra em `embedded.js` uma função que cria o rascunho e devolve o mesmo formato de antes. Erros de negócio chegam ao legado como `AppError`.

## Saída do legado
Saem as rotas migradas, `IntakeService`, `nfRoutes`, `services/nf/`, `NfCollectorLogRepository`, `uploadReceipt.js` e `config/storage.js`. `intakeRoutes` e `IntakeController` ficam só com `confirm`. `AiParseService` e o leitor heurístico ficam para a lista de compras. Os casos de `nfUrlParser`, `nfCollectors` e `textIntakeParser` são portados para Vitest, e `proposeIntake.test.mjs` passa a usar a ponte. Os testes de upload e de paridade de `single-process.int.spec.ts` e a verificação de `tools/smoke-image.mjs` são redirecionados, preservando o que comprovam.

## Observabilidade
- **Logs:** `inventory.intake_drafted` (origem, leitor, contagens), `inventory.parse_fallback` (motivo), `inventory.receipt_failed` (código), `inventory.nf_collected` (UF, resultado, código).
- **Métricas:** Etapa 8. `nf_collector_logs` já guarda o resultado por UF.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Chave de acesso, casamento, leitores, adapters de IA e de NF com `fetch` simulado, casos de uso em memória |
| integration | Repositório, casamento com apelidos e `pg_trgm`, paginação, edição concorrente, contagem de consultas |
| contract | Cada rota no processo único, upload sem disco e ponte do assistente |
| browser | Texto, foto e nota no web local; foto com um servidor de IA simulado e nota com `NF_MOCK_COLLECTOR` |

## Conceitos aplicados
- Hexagonal — `04-arquitetura.md` §4 — portas de leitura e persistência.
- Strategy, Factory e Adapter — `04-arquitetura.md` §7 — leitores por UF e escolha do leitor.
- Decorator — `04-arquitetura.md` §7 — `FallbackTextParser`.
- Aberto/fechado — `04-arquitetura.md` §2 — uma UF nova é um adapter registrado na factory.
- Segurança e rate limit — `06-api-rest.md` §8 — autorização por objeto, limite diário e restrição de destinos.
- Paginação — `06-api-rest.md` §6 — cursor na listagem.
- N+1 — `07-banco-de-dados.md` §4 — casamento e gravação em lote.

## Decisões
1. **Sem leitor heurístico de foto.** O roadmap cita um, mas não existe leitura de imagem sem IA. No lugar dele, `UnavailableReceiptParser` responde `503` como hoje.
2. **Rascunhos pessoais.** As tabelas não têm `household_id`, e compartilhar um rascunho em edição mudaria o produto sem necessidade.
3. **`POST /api/intakes`** dá à origem `manual`, já prevista no banco, um caminho com preview. Hoje a entrada manual do web usa o cadastro em lote, coberto pelo ADR-0023.
4. **Casamento em etapas:** igualdade de nome, igualdade de apelido e pontuação do legado sobre nomes e apelidos. Só para os itens restantes, uma consulta em lote por trigramas aceita o melhor candidato com semelhança de pelo menos 0,6, para textos com 4 ou mais caracteres.
5. **Unidades da nota corrigidas.** O legado produzia `pct` e `cx`, que não existem no enum do banco.
6. **A UF vem sempre da chave.** O legado previa recorrer ao corpo ou ao perfil, mas uma chave válida sempre traz a UF. `stateCode` continua aceito e ignorado.
7. **`details.cause` deixa de ser enviado**, porque expunha mensagens internas. O web não o lê.
8. **`collector-stats` restrito à própria pessoa.** O web não usa a rota, e o legado mostrava o total de todos.
9. **`productId` validado já na edição.** O legado só conferia na confirmação.
10. **`mediaUrl` continua na resposta, sempre `null`**, para não quebrar o contrato.
11. **`fetch` em vez do SDK da OpenAI:** uma única chamada, sem nova dependência e com prazo explícito.
12. **Limite diário em `shared/`** desde já, para o assistente reutilizá-lo na Etapa 6. Durante o intervalo até a spec 010, a baixa legada conta à parte.
13. **Id malformado resulta em `404`**, e quantidades abaixo de 0,001 ou acima da capacidade da coluna resultam em `422`.
14. **Leituras automáticas acima de 200 itens** são recusadas com `422`.

## Riscos
- Portais mudam de layout ou redirecionam para outro domínio — a lista de domínios cobre o domínio da fazenda estadual de cada UF, e a falha leva à foto.
- Casamentos aproximados errados — o limiar é conservador e o preview permite corrigir.
- Perder comportamento ao portar os leitores — os testes legados são portados junto.
- `multer` e `cheerio` aumentam a memória — `tools/smoke-image.mjs` confere o limite.
