# 036 — Telas restantes no visual de app

**Status:** concluída
**Contexto (módulo):** lista | financeiro | assistente | notificações | conta
**Etapa:** [12](../../05-roadmap.md#etapa-12--redesign-do-app)
**ADRs relacionados:** [ADR-0036](../../adr/0036-offline-parcial-no-cliente.md), [ADR-0037](../../adr/0037-shell-de-app-nav-flutuante-e-sidebar.md)

## Problema
Mesmo com shell, início, produto e compra novos, lista, financeiro, chat, alertas, conta e a baixa de vários itens continuariam com o visual de sistema e quebrariam a sensação de um único app.

## Objetivo
Percorrer o app inteiro e encontrar o mesmo ritmo visual e de toque, sem mudar as regras dessas áreas.

## Requisitos funcionais
- **RF-01** — Lista de compras (incluindo modo papel, compartilhar e estimativa) usa o visual de app; no mercado, marcar item continua sendo o gesto principal.
- **RF-02** — Financeiro apresenta o mês e as categorias em cartões legíveis no celular.
- **RF-03** — Assistente ocupa a tela como conversa; propostas continuam levando ao preview.
- **RF-04** — Alertas e conta (perfil, casa, preferências, exclusão) usam o mesmo shell e os mesmos padrões de folha e botão.
- **RF-05** — Baixa de vários itens (texto/voz) e o preview correspondente usam o visual de app.
- **RF-06** — Estados vazio, carregando, erro e sem conexão seguem o mesmo padrão em todas essas telas.

## Regras de negócio
- **RN-01** — Proposta do assistente que altera estoque ou lista não grava sem a revisão já exigida hoje.
- **RN-02** — Excluir conta continua exigindo confirmação explícita.
- **RN-03** — Lista compartilhada pública permanece acessível sem login e sem o shell autenticado.

## Requisitos não funcionais
- **RNF-01** — Nenhuma dessas telas reintroduz a `AppBar` e a `BottomNavigation` antigas.

## Critérios de aceite
- **CA-01** (RF-01) — **Dado** a lista ativa **quando** marco um item no celular **então** a marcação grava como hoje e o layout segue o visual de app.
- **CA-02** (RF-02) — **Dado** o financeiro numa viewport de 390 px **quando** abro a tela **então** o total do mês e as categorias são legíveis sem rolagem horizontal.
- **CA-03** (RF-03, RN-01) — **Dado** uma proposta de entrada ou baixa no chat **quando** a aceito **então** vou ao preview, sem gravar direto.
- **CA-04** (RF-04, RN-02) — **Dado** a exclusão de conta **quando** confirmo **então** o fluxo atual de exclusão se completa.
- **CA-05** (RF-05) — **Dado** a baixa de vários itens **quando** envio um texto **então** chego ao preview no visual novo.
- **CA-06** (RF-06) — **Dado** uma dessas telas sem dados **quando** ela carrega **então** o estado vazio usa o mesmo componente padrão das outras telas do redesign.
- **CA-07** (RN-03, RNF-01) — **Dado** um link de lista compartilhada **quando** o abro sem login **então** vejo a lista pública, sem pílula nem sidebar autenticadas.
- **CA-08** (RNF-01) — **Dado** as rotas autenticadas restantes **quando** as abro no toque **então** a navegação é a pílula da spec 032.

## Fora de escopo
- Novas regras de sugestão da lista, de finanças ou do assistente.
- iOS.
- Landing page.

## Perguntas em aberto
- —
