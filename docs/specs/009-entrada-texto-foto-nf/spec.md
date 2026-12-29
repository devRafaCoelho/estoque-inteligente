# 009 — Entrada por texto, foto e nota fiscal

**Status:** em execução
**Contexto (módulo):** estoque
**Etapa:** [4](../../05-roadmap.md#etapa-4--núcleo-do-estoque-entrada-e-baixa)
**ADRs relacionados:** [ADR-0002](../../adr/0002-reestruturacao-incremental-strangler-fig.md), [ADR-0005](../../adr/0005-estilo-arquitetural-por-modulo.md), [ADR-0009](../../adr/0009-imagem-do-cupom-nao-e-persistida.md), [ADR-0020](../../adr/0020-erros-rfc-9457-compativeis-com-web-legado.md), [ADR-0025](../../adr/0025-fronteira-entre-catalogo-e-estoque-e-efeitos-da-confirmacao.md)

## Problema
A criação de rascunhos de entrada continua no legado, com IA, leitura de notas e SQL acoplados. O casamento de itens ignora os apelidos, o leitor de notas gera unidades que o banco recusa e aceita endereços que apenas parecem ser da SEFAZ.

## Objetivo
O módulo `inventory` cria e mantém os rascunhos de entrada de todas as origens. O web legado continua funcionando igual, e o casamento de itens passa a reconhecer apelidos e pequenos erros de digitação.

## Requisitos funcionais
- **RF-01** — O sistema cria um rascunho de entrada a partir de texto livre, digitado ou ditado.
- **RF-02** — O sistema cria um rascunho de entrada a partir da foto de um cupom.
- **RF-03** — O sistema cria um rascunho de entrada a partir do QR Code ou da chave de acesso de uma NF-e ou NFC-e.
- **RF-04** — O sistema cria um rascunho de entrada manual a partir de itens informados.
- **RF-05** — O assistente legado cria rascunhos de entrada pelo módulo `inventory`.
- **RF-06** — O sistema liga cada item lido a um produto existente, considerando nome, apelidos e semelhança.
- **RF-07** — O sistema lista as entradas da pessoa por situação e mostra o detalhe de uma delas.
- **RF-08** — A pessoa pode editar a loja e os itens de um rascunho.
- **RF-09** — A pessoa pode cancelar um rascunho ou todos os seus rascunhos de uma vez.
- **RF-10** — Qualquer pessoa pode consultar as UFs com leitura de nota, e uma pessoa autenticada pode consultar o resumo das próprias tentativas.
- **RF-11** — Toda rota tem contratos, aparece no OpenAPI e, quando existia no legado, sai de lá.

## Regras de negócio
- **RN-01** — Rotas, campos, status e mensagens de erro de negócio são os mesmos do legado, salvo as diferenças registradas no design.
- **RN-02** — Nenhuma operação desta spec altera o saldo.
- **RN-03** — Uma entrada pertence a quem a criou, mesmo dentro de uma casa. Entradas de outra pessoa são tratadas como inexistentes.
- **RN-04** — Itens só podem ser ligados a produtos do escopo.
- **RN-05** — Com chave de IA, o texto é interpretado pela IA. Sem chave, com falha ou quando a IA junta vários itens num só, vale o leitor heurístico.
- **RN-06** — A leitura por foto exige IA configurada e aceita uma imagem JPG, PNG ou WebP.
- **RN-07** — Interpretações de texto e de foto pelas rotas HTTP dividem um limite diário por pessoa. Notas fiscais, rascunhos manuais e propostas do assistente não consomem esse limite.
- **RN-08** — A chave de acesso tem 44 dígitos, dígito verificador válido e modelo 55 ou 65. A UF vem da chave. Há leitura para SP, MG, BA, RJ e PR, e a Bahia exige o QR completo.
- **RN-09** — Quando a nota não pode ser lida, a resposta sugere a foto do cupom. Cada tentativa de leitura é registrada.
- **RN-10** — No casamento, nome idêntico vence apelido idêntico, que vence semelhança parcial.
- **RN-11** — Só rascunhos podem ser editados ou cancelados.

## Requisitos não funcionais
- **RNF-01** — A imagem do cupom existe só em memória durante a requisição. O limite padrão é 8 MB.
- **RNF-02** — Logs não contêm a imagem, o texto enviado, os itens, a chave de acesso nem a URL da nota.
- **RNF-03** — O leitor de notas só acessa endereços dos portais oficiais da UF, inclusive em redirecionamentos e páginas internas.
- **RNF-04** — A IA tem até 20 s para texto e 60 s para foto; cada acesso a um portal tem até 20 s. Nenhuma transação fica aberta durante essas chamadas.
- **RNF-05** — Um rascunho tem no máximo 200 itens.
- **RNF-06** — Listar entradas e casar itens fazem um número fixo de consultas, independente da quantidade de itens.

## Critérios de aceite
- **CA-01** (RF-01, RN-02, RN-05) — **Dado** a API sem chave de IA **quando** envio "2kg arroz, 1 leite" **então** recebo `201` com um rascunho de dois itens e `parser` igual a `heuristic`, e o saldo não muda.
- **CA-02** (RF-01, RN-05) — **Dado** a IA configurada **quando** ela responde itens válidos **então** `parser` é `gemini`. Se ela falhar ou juntar vários itens, o rascunho sai do leitor heurístico. Texto sem itens reconhecíveis resulta em `422`.
- **CA-03** (RF-02, RN-06, RNF-01) — **Dado** uma foto de cupom **quando** envio **então** recebo `201` com loja e itens, nenhum arquivo é gravado e o rascunho guarda só tipo, nome e tamanho da imagem.
- **CA-04** (RF-02, RN-06) — **Dado** a leitura por foto **quando** falta a imagem, o tipo é inválido, o tamanho passa do limite ou a IA não está configurada **então** recebo `400`, `400`, `413` e `503`. Falhas da IA mantêm os status e mensagens do legado.
- **CA-05** (RN-07) — **Dado** o limite diário esgotado **quando** envio texto ou foto **então** recebo `429` com `details.code` igual a `ai_daily_limit`. Ler uma nota continua permitido.
- **CA-06** (RF-03, RN-08) — **Dado** uma página de exemplo de cada uma das cinco UFs **quando** leio a nota **então** recebo um rascunho `nf_qr` com os itens. Itens em "PCT" e "CX" saem como `pack` e `box`.
- **CA-07** (RF-03, RN-08, RN-09) — **Dado** uma chave inválida, uma UF sem suporte, um portal fora do ar ou uma nota sem itens **quando** envio **então** recebo o status e os `details` (`code`, `fallback`, `supported`) do legado. As tentativas ficam registradas.
- **CA-08** (RNF-03) — **Dado** um QR cujo endereço só contém o nome do portal no caminho ou na query **quando** envio **então** esse endereço não é acessado. O mesmo vale para redirecionamentos a outros domínios.
- **CA-09** (RF-04, RN-02) — **Dado** uma lista de itens **quando** crio um rascunho manual **então** recebo `201` com origem `manual`, sem alterar o saldo.
- **CA-10** (RF-05, RN-07) — **Dado** o assistente legado no processo único **quando** ele propõe uma compra **então** o rascunho `chat` é criado por `inventory` e o limite de interpretações não é consumido.
- **CA-11** (RF-06, RN-04, RN-10) — **Dado** "Sabonete" com apelido "barra de banho" **quando** o item lido é "barra de banho" ou "sabonette" **então** ele é ligado ao produto. Produtos de outra casa nunca são usados.
- **CA-12** (RF-07, RN-03) — **Dado** 25 rascunhos **quando** listo com `limit=10` e sigo `nextCursor` **então** percorro todos sem repetição. A entrada de outra pessoa resulta em `404`.
- **CA-13** (RF-08, RN-04, RN-11) — **Dado** um rascunho **quando** salvo alterações **então** recebo o detalhe atualizado. Ligar um produto de outra casa resulta em `404`, e editar uma entrada confirmada resulta em `400`.
- **CA-14** (RF-09, RN-11) — **Dado** três rascunhos **quando** cancelo um e depois limpo os demais **então** a limpeza informa `cleared: 2`.
- **CA-15** (RF-10) — **Dado** tentativas de duas pessoas **quando** consulto o resumo **então** vejo só as minhas. A cobertura de UFs responde sem login.
- **CA-16** (RNF-02, RNF-04) — **Dado** leituras com sucesso e com falha **quando** inspeciono os logs **então** não encontro o conteúdo enviado. Uma IA que não responde é interrompida no prazo.
- **CA-17** (RNF-05, RNF-06) — **Dado** rascunhos com 2 e com 50 itens **quando** caso os itens ou listo **então** o número de consultas é o mesmo. Enviar 201 itens resulta em `422`.
- **CA-18** (RF-11, RN-01) — **Dado** as rotas desta spec **quando** chamadas no processo único **então** vêm do Nest e obedecem ao contrato. Um rascunho criado aqui pode ser confirmado.
- **CA-19** (RN-01) — **Dado** o web legado sem alterações **quando** crio entradas por texto, foto e nota, edito, salvo e cancelo **então** tudo funciona como antes.

## Fora de escopo
- Confirmar a entrada e remover a coluna `media_url` — spec 011.
- Novas UFs e contorno de captcha dos portais — a alternativa continua sendo a foto.
- Aprender apelidos automaticamente a partir das correções — funcionalidade nova, sem pedido.
- Bloquear a leitura repetida da mesma nota — o legado não bloqueia.
- Limite de IA persistente ou compartilhado entre instâncias — há uma única instância.
- Leitura assíncrona da foto — opcional na Etapa 9.

## Perguntas em aberto
- —
