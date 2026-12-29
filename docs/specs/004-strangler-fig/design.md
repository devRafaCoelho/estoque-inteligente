# 004 — Design: Strangler Fig e deploy em container

## Estilo arquitetural
**Escolha:** não se aplica a um módulo. É a fachada do Strangler Fig no mesmo processo, já decidida no [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md).
**Por quê:** um deploy e um serviço cabem no Render Free, e cada rota pode mudar de lado de forma independente.
**Por que não um proxy para outro serviço:** consome o dobro de horas gratuitas e acrescenta latência; fica como plano B. **Por que não reescrever as rotas agora:** contraria a migração incremental.

## Encaminhamento

```mermaid
flowchart LR
  C[Cliente] --> L[Log e id de correlação]
  L --> D{Rota registrada<br/>no Nest?}
  D -- sim --> N[Nest: CORS, JSON,<br/>guard, controller, filtro]
  D -- não --> E[Express legado intacto]
  N --> DB[(PostgreSQL)]
  E --> DB
```

A abordagem preferida é um despachante na frente das duas aplicações:

1. Na subida, o Nest é inicializado e a lista de rotas (método e caminho) é extraída dos controllers e do Swagger.
2. Um servidor HTTP recebe tudo, aplica log e correlação e entrega a requisição intacta ao Nest ou ao legado.
3. O preflight `OPTIONS` vai para o lado dono do caminho.

Assim o corpo da requisição nunca é lido duas vezes e cada lado mantém seus middlewares. O Nest lê o corpo antes de rotear, com limite de 100 kB, e responde `404` para o que não conhece; por isso colocar o legado depois dele exigiria mexer nos dois.

A lista de rotas é automática: criar um controller basta para a rota sair do fallback. Uma rota parametrizada do Nest (como `/api/products/:id`) pode capturar um caminho fixo do legado; a spec de cada módulo confere essas colisões.

### Spike
Código descartável que confirma os pontos abaixo. O resultado e a abordagem final são registrados nesta seção.

| Ponto | O que confirmar | Resultado |
|-------|-----------------|-----------|
| Roteamento | Extração confiável das rotas do Nest 12, incluindo parâmetros, `HEAD` e arquivos do Swagger | **Ok.** Depois de `app.init()`, o roteador do Express 5 usado pelo Nest expõe cada rota com método e caminho. Rotas com parâmetro, `HEAD`, maiúsculas e barra final foram para o Nest. Os middlewares globais aparecem como `/{*splat}` e precisam ser ignorados; os arquivos estáticos do Swagger ficam sob `/api/docs/`, sem rota própria. |
| Carga do legado | O Nest em ESM carrega `legacy/api/src/app.js`, que é CommonJS | **Ok.** `createRequire` carrega o Express 4 do legado no mesmo processo. |
| Corpo | JSON de até 2 MB e multipart chegam intactos ao legado | **Ok.** JSON de 1,9 MB foi lido pelo legado. Um upload de 500 kB chegou em memória e um de 9 MB recebeu `413`. |
| CORS e erros | Respostas idênticas às do legado avulso | **Ok.** Preflight, `401`, `404`, `422` e JSON inválido tiveram o mesmo status, cabeçalhos e corpo. |
| Guard global | Não interfere nas rotas públicas do legado | **Ok.** `/api/product-categories` respondeu `200` sem token. |
| Render | O serviço existente aceita trocar o runtime de Node para Docker | **Ok.** Em Settings > Build > Source > Edit, o diálogo Update Source oferece Docker. O diálogo não tem o campo Dockerfile Path e inicia um deploy ao confirmar. |

**Decisão:** seguir com o despachante antes das duas aplicações. O plano B do ADR-0002 não é necessário.

**Abordagem final:** a lista de rotas vem do roteador do Express do Nest, já inicializado, e o casamento de caminhos usa o mesmo mecanismo dele. Assim o despachante concorda com o Nest em parâmetros, maiúsculas e barra final. A rota curinga dos middlewares fica de fora, e o prefixo `/api/docs/` é atribuído ao Nest.

**Render:** o Dockerfile continua em `apps/api/Dockerfile`. O primeiro build após a troca procura `./Dockerfile` e pode falhar, enquanto a instância atual segue no ar; em seguida o caminho é ajustado nas configurações do serviço.

## Integração com o legado

- `@estoque/api` depende de `@estoque/legacy-api`. Só `apps/api/src/legacy-bridge/` acessa o legado, e uma regra nova do dependency-cruiser garante isso.
- `legacy/api/src/index.js` abre a própria porta, então não é usado. Um ponto de entrada novo no legado expõe a aplicação, o aquecimento de e-mail e Google e o fechamento do pool.
- `ensureSchemaMigrations` e `ensureReferenceData` não rodam no processo único. O primeiro recria índices a cada subida, o que conflita com o schema sob migrations.
- O `index.js` antigo é mantido para a reversão.
- Hoje o legado registra `uncaughtException` e `unhandledRejection` e continua rodando. Enquanto ele existir, o processo único mantém esse comportamento, para não introduzir quedas que antes não aconteciam.
- Um único `.env`, em `apps/api/`, reúne as variáveis dos dois lados. O legado continua validando as suas na carga.
- O script `dev` do legado é renomeado, para o `pnpm dev` da raiz não subir dois servidores na porta 3001.

## Contratos da API

| Método | Rota | Atendida por | Request | Response | Erros |
|--------|------|--------------|---------|----------|-------|
| GET | `/health` | Nest | — | `HealthResponse` | — |
| GET | `/api/docs`, `/api/docs-json` | Nest | — | OpenAPI | — |
| Qualquer | Demais caminhos | Legado | Inalterado | Inalterado | Formato legado |

Nenhum schema novo. Rotas inexistentes continuam recebendo o `404` do legado enquanto ele existir. A única novidade visível é o cabeçalho `X-Request-Id`.

## Banco
- **Migrations:** nenhuma além das da spec 003.
- **Adoção em produção:** comparar o schema real com o da baseline, ensaiar numa branch do Neon copiada de `production`, criar uma branch de segurança e só então rodar `prisma migrate resolve --applied 0_baseline` e `prisma migrate deploy`.
- **Conexão para migrations:** `DIRECT_DATABASE_URL`, opcional. Sem ela, a URL direta é derivada de `DATABASE_URL` removendo o sufixo `-pooler` do host do Neon.
- **Índices, triggers e views:** sem mudanças.
- **Concorrência:** durante o deploy, a instância antiga atende por instantes sobre o schema novo. As mudanças desta etapa são aditivas. Dois pools convivem no processo; o do Prisma fica pequeno.

## Container

| Item | Escolha |
|------|---------|
| Arquivo | `apps/api/Dockerfile`, com contexto na raiz do repositório e `.dockerignore` |
| Base | `node:26-slim` (Debian), mais previsível com o Prisma que Alpine |
| Build | Instala só `@estoque/api` e suas dependências do workspace, gera o cliente Prisma e compila |
| Execução | Dependências de produção, `dist/`, migrations, seed compilado e os arquivos do legado, inclusive `assets/` |
| Usuário | `node`, sem privilégios |
| Processo | `node` como processo principal, para receber o `SIGTERM` |
| Escrita em disco | Só `EMAIL_PREVIEW_DIR`, apontado para `/tmp` na imagem |

### Subida
1. Validar a configuração.
2. Consultar `_prisma_migrations` com `pg` e comparar com as pastas de migration.
3. Havendo pendência, rodar `prisma migrate deploy` e o seed.
4. Iniciar o servidor em `0.0.0.0`, na `PORT` definida pelo Render.

Um banco com tabelas e sem histórico de migrations interrompe a subida com uma mensagem que orienta a adoção manual.

### Desligamento
Ao receber `SIGTERM`, o servidor fecha conexões ociosas e espera as ativas. Depois fecha o Nest, o Prisma e o pool do legado. Passados 20 segundos, as conexões restantes são encerradas à força.

## Deploy

| Campo no Render | Valor |
|-----------------|-------|
| Runtime | Docker |
| Dockerfile Path | `apps/api/Dockerfile` |
| Build Context | Raiz do repositório |
| Health Check Path | `/health` |
| Auto-Deploy | After CI Checks Pass |
| Build Filters | `apps/api/**`, `packages/contracts/**`, `legacy/api/**`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.dockerignore` |

O CI ganha a construção e um teste de fumaça da imagem. Para que uma falha bloqueie o merge, isso entra num job já obrigatório ou o novo job é incluído no ruleset.

**Reversão:** voltar o serviço ao runtime Node com os comandos registrados em `legacy/api/README.md`. O legado avulso funciona sobre o schema migrado.

## Observabilidade
- **Logs:** um log por requisição, com `requestId` e `upstream` (`nest` ou `legacy`), o que permite acompanhar o avanço da migração. No legado, o token em `/api/shopping-lists/shares/public/:token` é mascarado.
- **Eventos de ciclo de vida:** migrations aplicadas ou dispensadas, início e fim do desligamento.
- **Métricas:** ficam para a Etapa 8.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Despachante, máscara de caminhos, decisão de migrar e derivação da URL direta |
| integration | Paridade entre legado avulso e processo único; rota de teste do Nest sob prefixo legado; subida com e sem migrations |
| e2e | `legacy/api/tests/apiFlow.test.mjs` contra o processo único |
| container | Usuário, conteúdo da imagem, subida, memória e `SIGTERM` |
| browser | App local e app em produção depois da troca |
| manual | Ensaio no Neon, adoção em produção e comparação de latência |

## Conceitos aplicados
- Strangler Fig — Martin Fowler, "StranglerFigApplication" — fachada única com fallback para o legado.
- Dockerfile multi-stage e graceful shutdown — `05-docker-kubernetes.md` §2 — imagem da API e tratamento de `SIGTERM`.
- Migrations — `07-banco-de-dados.md` §4 — adoção da baseline em produção.
- Logs estruturados — `08-observabilidade.md` §2 — correlação também nas rotas legadas.

## Decisões
1. **Despachante antes das duas aplicações**, confirmado pelo spike — isola os middlewares de cada lado.
2. **Migrations na subida do container** — [ADR-0021](../../adr/0021-migrations-na-subida-do-container.md).
3. **Mesmo serviço no Render** — preserva URL, variáveis e CORS.
4. **Dois Swaggers durante a migração** — `/api/docs` para o Nest e `/api-docs` para o legado.
5. **Ponte única com o legado** — facilita remover tudo na Etapa 6.

## Riscos
- A troca de runtime no Render dispara um build antes de o Dockerfile Path poder ser informado — uma falha nesse build mantém a instância atual no ar.
- Cold start mais lento com Nest e Prisma — dispensar a CLI quando não há pendências e comparar o tempo de subida com o atual.
- A CLI do Prisma aumenta a imagem — aceitável nesta etapa; medir quando o Dockerfile existir.
- Manter o processo vivo após uma exceção não capturada pode esconder falhas — esses eventos saem como erro no log, e o comportamento é revisto ao desligar o legado.
- O `run-e2e.mjs` espera uma mensagem de log do legado para saber que a API está pronta — passa a esperar `/health`.
