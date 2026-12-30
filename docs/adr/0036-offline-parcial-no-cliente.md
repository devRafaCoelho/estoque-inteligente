# ADR-0036 — Offline parcial no cliente, com cache de leitura e fila idempotente de baixas

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [030](../specs/030-offline-parcial/spec.md)

## Contexto
A Etapa 11 pede consulta sem conexão e baixa registrada offline que sincroniza uma única vez. A confirmação de baixa já exige `Idempotency-Key` ([ADR-0032](./0032-encerramento-das-excecoes-da-migracao.md)), e toda escrita de estoque passa por um preview confirmado.

## Decisão
1. **Tudo no cliente.** Cache e fila ficam em `shared/offline/`. A API não muda.
2. **Cache com prioridade para a rede.** Produtos, referências e lista ativa são buscados na API; só uma falha de rede ou indisponibilidade usa a última cópia, revalidada pelo contrato. As cópias são pré-carregadas ao abrir o app.
3. **Baixa offline com preview.** Sem conexão, a pessoa escolhe produtos, revisa um rascunho local na mesma tela de preview e confirma. Só então a baixa entra na fila. Uma confirmação online que perde a conexão também entra na fila, com a mesma chave.
4. **Sincronização em duas etapas.** O app cria o rascunho no servidor, grava o id recebido e confirma com corpo e `Idempotency-Key` fixos. Se a confirmação for recusada e o rascunho já estiver confirmado, a baixa é dada como sincronizada, o que cobre chaves vencidas após 24 horas.
5. **Conflitos.** A API decide com o saldo real. Uma recusa fica visível para a pessoa revisar ou descartar.
6. **Detecção de conexão** pelos eventos `online`/`offline` e pelo resultado das chamadas à API, numa única implementação em `platform/network/` que serve à web e à WebView.
7. **Armazenamento junto da sessão.** Os dados usam o mesmo armazenamento da sessão, separados por pessoa: duram entre aberturas no Android e enquanto a aba existir na web. O cache é apagado ao sair; a fila aguarda a mesma pessoa voltar.

## Alternativas consideradas
- **Cache no service worker** — não existe no app Android e dificulta separar dados por pessoa.
- **Nova rota que cria e confirma de uma vez** — muda a API sem ganho de segurança; o pior caso atual é um rascunho órfão.
- **IndexedDB ou SQLite** — desnecessários para poucas centenas de registros.
- **`localStorage` na web** — deixaria dados do estoque no navegador depois de encerrada a sessão e exigiria coordenar várias abas.
- **`@capacitor/network`** — mais um plugin, sem dispensar a checagem pelas chamadas à API.

## Consequências
- Positivas: nenhuma mudança na API; o preview continua obrigatório; repetir a sincronização é seguro.
- Negativas / custos aceitos: na web, fechar a aba descarta baixas pendentes; o saldo exibido offline não desconta a fila; uma falha entre criar o rascunho e gravar o id pode deixar um rascunho órfão.
- O que faria revisitar a decisão: outras escritas offline serem necessárias ou o volume de dados crescer muito.
