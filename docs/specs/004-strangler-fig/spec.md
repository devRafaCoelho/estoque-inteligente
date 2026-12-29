# 004 — Strangler Fig e deploy em container

**Status:** em execução
**Contexto (módulo):** plataforma
**Etapa:** [2](../../05-roadmap.md#etapa-2--api-nest-esqueleto-transversais-e-strangler-fig)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0008](../../adr/0008-postgres-neon-prisma-migrations.md), [ADR-0009](../../adr/0009-imagem-do-cupom-nao-e-persistida.md), [ADR-0011](../../adr/0011-hospedagem-custo-zero-uso-pessoal.md), [ADR-0017](../../adr/0017-branches-curtas-pr-ci-obrigatorio.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md), [ADR-0021](../../adr/0021-migrations-na-subida-do-container.md)

## Problema
Com a [spec 003](../003-api-nest-esqueleto/spec.md), a API Nest existe, mas só roda localmente e separada do legado. Para migrar um módulo por vez, as duas precisam atender no mesmo endereço, e a produção precisa passar a rodar esse conjunto sem interromper o uso.

## Objetivo
A API Nest vira a única porta de entrada em produção, num container Docker, e entrega ao legado tudo o que ainda não foi migrado. O app funciona exatamente como antes.

## Requisitos funcionais
- **RF-01** — Um spike valida a convivência de Nest e legado no mesmo processo (roteamento, JSON, multipart, CORS e erros) antes da implementação definitiva.
- **RF-02** — Um único processo atende todas as requisições. Rotas registradas no Nest são atendidas por ele; todas as outras vão para o legado.
- **RF-03** — O legado mantém seu próprio tratamento de corpo, upload, CORS, autenticação e erros.
- **RF-04** — Requisições atendidas pelo legado também recebem id de correlação e log de requisição.
- **RF-05** — O legado deixa de alterar o schema e de preencher catálogos na subida. O aquecimento dos serviços externos continua.
- **RF-06** — `pnpm dev` sobe o processo único na porta 3001, junto com o web, usando um só arquivo de ambiente.
- **RF-07** — O teste de fluxo do legado passa a rodar contra o processo único.
- **RF-08** — Um Dockerfile multi-stage gera a imagem da API, executada por um usuário sem privilégios.
- **RF-09** — Ao iniciar, o container aplica migrations pendentes e o seed antes de abrir a porta ([ADR-0021](../../adr/0021-migrations-na-subida-do-container.md)).
- **RF-10** — Ao receber `SIGTERM`, a API para de aceitar conexões, conclui as requisições em andamento e fecha as conexões com o banco.
- **RF-11** — O CI constrói a imagem e verifica que ela sobe.
- **RF-12** — O banco de produção adota a baseline e recebe as migrations.
- **RF-13** — O serviço atual do Render passa a publicar a imagem Docker, mantendo URL, variáveis e a espera pelo CI.
- **RF-14** — README, `AGENTS.md` e `docs/` descrevem o novo funcionamento e o procedimento para reverter o deploy.

## Regras de negócio
- **RN-01** — Rotas, respostas, status e mensagens do legado não mudam, e o web não é alterado.
- **RN-02** — Sessões abertas antes da troca continuam válidas.
- **RN-03** — A imagem do cupom continua sendo processada só em memória.
- **RN-04** — Os dados de produção são preservados. A adoção da baseline é ensaiada antes numa cópia do banco.
- **RN-05** — Nesta etapa, nenhuma rota de negócio sai do legado.

## Requisitos não funcionais
- **RNF-01** — Custo mensal adicional = R$ 0, com um único serviço no plano Free do Render.
- **RNF-02** — O desligamento termina em até 25 segundos, abaixo dos 30 segundos que o Render concede.
- **RNF-03** — A memória do processo em repouso fica abaixo de 300 MB, dentro dos 512 MB da instância.
- **RNF-04** — A imagem não contém `.env`, segredos nem o código do web.
- **RNF-05** — O encaminhamento acrescenta menos de 10 ms à mediana de uma rota legada, medido localmente.
- **RNF-06** — O token presente no caminho de uma lista compartilhada não aparece nos logs novos.
- **RNF-07** — É possível voltar ao deploy anterior do legado sem desfazer mudanças no banco.
- **RNF-08** — O CI completo continua terminando em até 10 minutos.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** o spike concluído **quando** leio o registro no design **então** há resultado para cada ponto avaliado e a decisão de seguir ou de acionar o plano B do ADR-0002.
- **CA-02** (RF-02, RN-05) — **Dado** o processo no ar **quando** chamo `/health` e `/api/docs` **então** o Nest responde; **quando** chamo `/api/products` ou `/api-docs` **então** o legado responde.
- **CA-03** (RF-02) — **Dado** uma rota de teste registrada no Nest sob um prefixo do legado **quando** chamo essa rota e outra do mesmo prefixo **então** cada uma é atendida pelo lado certo.
- **CA-04** (RF-03, RN-01) — **Dado** o processo único **quando** envio JSON válido, JSON entre 100 kB e 2 MB e JSON inválido a rotas legadas **então** as respostas são as mesmas do legado avulso.
- **CA-05** (RF-03, RN-03) — **Dado** um upload multipart **quando** envio a `/api/intakes/parse-image` **então** o arquivo chega ao legado em memória, um arquivo acima do limite recebe `413` e nada é gravado em disco.
- **CA-06** (RF-03, RN-01) — **Dado** preflight, rota pública, rota sem token e rota inexistente **quando** passam pelo processo único **então** status, cabeçalhos de CORS e corpo são os mesmos do legado avulso.
- **CA-07** (RF-04, RNF-06) — **Dado** uma chamada à rota pública de lista compartilhada **quando** ela termina **então** há um log com o id de correlação e sem o token do link.
- **CA-08** (RF-05) — **Dado** o processo único **quando** ele sobe **então** o legado não executa comandos de alteração de schema nem de carga de catálogos.
- **CA-09** (RF-06) — **Dado** um clone limpo **quando** sigo o README e rodo `pnpm dev` **então** o web em `localhost:5173` funciona com a API em `localhost:3001`.
- **CA-10** (RF-07, RN-01) — **Dado** o teste de fluxo do legado, sem mudanças nas verificações, **quando** roda contra o processo único **então** passa.
- **CA-11** (RF-08, RNF-03, RNF-04) — **Dado** a imagem construída **quando** a inspeciono e inicio **então** o processo não roda como root, não há `.env` nem código do web e a memória em repouso fica abaixo de 300 MB.
- **CA-12** (RF-09) — **Dado** um banco vazio **quando** o container inicia **então** migrations e seed são aplicados antes de `/health` responder. Numa nova subida sem pendências, a CLI do Prisma não é executada. Se uma migration falhar, o container encerra com erro.
- **CA-13** (RF-10, RNF-02) — **Dado** uma requisição em andamento **quando** o container recebe `SIGTERM` **então** ela é concluída e o processo sai com código 0 em até 25 segundos.
- **CA-14** (RF-11, RNF-08) — **Dado** um PR que quebra o build ou a subida da imagem **quando** o CI roda **então** o merge fica bloqueado.
- **CA-15** (RF-12, RN-04) — **Dado** o ensaio aprovado numa cópia **quando** a baseline é adotada em produção **então** a contagem de linhas das tabelas é a mesma de antes e o histórico de migrations está registrado.
- **CA-16** (RF-13, RN-01, RN-02, RNF-01) — **Dado** o deploy em Docker concluído **quando** abro o app na URL de sempre **então** a sessão anterior continua ativa, o painel carrega e o serviço segue no plano Free.
- **CA-17** (RF-13) — **Dado** um merge que altera `apps/api` ou `packages/contracts` **quando** o CI da `main` passa **então** o Render inicia o deploy.
- **CA-18** (RNF-05) — **Dado** a mesma rota legada **quando** comparo localmente o legado avulso e o processo único **então** a diferença de mediana é menor que 10 ms.
- **CA-19** (RF-14, RNF-07) — **Dado** o banco já migrado **quando** subo o legado avulso com os comandos do procedimento de reversão **então** o teste de fluxo passa.

## Fora de escopo
- Migrar rotas de negócio e remover rotas do legado — Etapas 3 a 6.
- Unificar o Swagger do legado com o do Nest — o do legado some junto com ele na Etapa 6.
- Converter os logs internos do legado para pino — trabalho descartável.
- Rodar a API dentro do Docker Compose no dia a dia — o desenvolvimento continua com `pnpm dev`.
- Ping em `/health` e e-mail em produção — pendências já registradas.

## Perguntas em aberto
- —
