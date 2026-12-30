# 01 — Produto

## Visão

O **Estoque Inteligente** é um assistente de estoque doméstico, pensado para o **celular**. Ajuda a saber o que tem em casa, o que está acabando e o que precisa comprar, sem depender da memória.

**Não é** ERP de loja, marketplace, app de receitas nem leitor de código de barras.

**Uso atual:** pessoal, em casa, sem divulgação. Venda é possibilidade futura ([07-futuro.md](./07-futuro.md)).

| Superfície | Situação |
|------------|----------|
| Web app (PWA, mobile-first) | Existe |
| App Android (Capacitor) | Pronto — APK instalado direto ([guia](../apps/web/ANDROID.md)) |
| Uso sem conexão | Pronto — consulta de produtos e lista; baixas confirmadas são enviadas quando a conexão volta |
| App iOS (Capacitor) | Opcional; exige Mac + conta Apple Developer |

## Princípios

| Objetivo | Como |
|----------|------|
| Cadastro sem atrito | Texto, voz, foto do cupom ou QR da NF-e → lista pronta para revisar |
| Estoque fiel | Baixas rápidas, estimativa de consumo, lembretes |
| Lista útil | Regras automáticas + ajustes + compartilhamento |
| Controle de gastos | Compra com preço vira gasto; visão por mês e categoria |
| Nada grava sem revisão | Preview obrigatório antes de confirmar |

## Funcionalidades

| Área | O que faz |
|------|-----------|
| Conta | Cadastro e login (e-mail/senha, Google; Apple preparado), reset de senha, perfil, preferências; páginas de endereço inexistente e de falha de tela |
| Casa (família) | Dono cria a casa e convida por e-mail; membros compartilham estoque e lista |
| Produtos | Catálogo do estoque com categoria, unidade, apelidos (aliases), quantidade e histórico |
| Entrada (compra) | Texto, voz, foto do cupom, QR/chave da NF-e ou manual → rascunho → **preview** → confirmar |
| Baixa (consumo) | Texto/voz ou atalho ("usei o usual", "acabou") → **preview** → confirmar |
| Lista de compras | Gerada por regras (estoque baixo/zerado, tempo de recompra) + edição; modo "paper"; link de compartilhamento; estimativa de gasto |
| Financeiro | Gastos por mês e categoria, tendências e dicas |
| Painel | Resumo do estoque, alertas e atalhos |
| Assistente (chat) | Perguntas ("o que falta?") e propostas de entrada/baixa/lista, sempre levando ao preview |
| Alertas | Estoque baixo/zerado, recompra, lembrete de baixa esquecida (nudge); in-app, push e digest por e-mail; horário silencioso |

**E-mail:** enquanto não houver domínio próprio, nenhum e-mail sai em produção (reset de senha, convite, boas-vindas e digest). Ver [ADR-0018](./adr/0018-email-adiado-ate-dominio-proprio.md).

### NF-e / NFC-e

Leitura por QR/chave nas UFs com leitor implementado (hoje SP, MG, BA, RJ, PR). Portal da SEFAZ fora do ar ou UF sem suporte → alternativa: foto do cupom.

## Regras de produto

Estas regras só mudam com ADR.

1. **Nenhuma escrita de estoque sem preview confirmado.** Toda entrada ou baixa nasce como rascunho.
2. **A imagem do cupom não é guardada.** Ela existe só durante o processamento; ficam apenas os dados extraídos ([ADR-0009](./adr/0009-imagem-do-cupom-nao-e-persistida.md)).
3. **Baixa maior que o estoque** é permitida, mas o preview avisa.
4. **Unidades e categorias padronizadas** (catálogos fixos).
5. **Escopo de dados:** conta individual ou casa; membro só vê dados da própria casa.
6. **IA com limite diário** por usuário (parse e chat separados); sem chave de IA, parser heurístico.
7. **Exclusão de conta** remove ou anonimiza os dados.

## Contextos do domínio

Cada contexto vira um módulo da API ([02-arquitetura.md](./02-arquitetura.md#módulos-e-estilo-de-cada-um)).

| Contexto | Responsabilidade |
|----------|------------------|
| Conta | Identidade, autenticação, perfil, preferências |
| Casa | Casa, membros, convites, escopo de acesso |
| Catálogo | Produtos, aliases, categorias, unidades, UFs |
| Estoque | Entradas, baixas, razão de movimentações (ledger), saldo, estimativa de consumo |
| Lista | Lista ativa, itens, regras de sugestão, compartilhamento |
| Financeiro | Compras com preço, gastos, tendências, dicas |
| Painel | Leitura agregada para a tela inicial |
| Notificações | Alertas, canais (in-app, push, e-mail), digest, nudges |
| Assistente | Chat com IA e ferramentas que propõem ações |

## Glossário (português ↔ código)

| Termo (docs) | Código | Significado |
|--------------|--------|-------------|
| Entrada / compra | `intake` | Registro de compra: rascunho → confirmado |
| Item da entrada | `intake item` | Linha do rascunho/compra |
| Baixa | `stock-out` | Registro de consumo |
| Movimentação | `stock movement` | Linha do razão (entrada, saída, ajuste) |
| Razão de estoque | `ledger` | Histórico de movimentações que explica o saldo |
| Preview | `preview` / `draft` | Tela de revisão antes de gravar / estado do registro |
| Confirmar | `confirm` | Transforma rascunho em movimentação definitiva |
| Casa | `household` | Conta familiar compartilhada |
| Membro / dono | `member` / `owner` | Papéis na casa |
| Produto | `product` | Item do estoque |
| Apelido | `alias` | Nome alternativo usado no casamento de itens |
| Casamento de itens | `matching` | Ligar item lido (texto/cupom) a um produto existente |
| Lista de compras | `shopping list` | Lista ativa da conta ou casa |
| Compartilhamento | `share` | Link público da lista com visão controlada |
| Gasto / compra financeira | `purchase` | Registro financeiro gerado ao confirmar entrada com preço |
| Lembrete de baixa | `nudge` | Sugestão de baixa provavelmente esquecida |
| Resumo por e-mail | `digest` | E-mail periódico com alertas |
| Leitor de NF | `nf collector` | Adaptador que lê a NF no portal de uma UF |
| Assistente | `assistant` | Chat com IA e ferramentas |

## Métricas de uso (orientação)

- Entradas por origem (texto, foto, QR, manual).
- **Taxa de correção no preview**: % de itens editados pelo usuário antes de confirmar (qualidade da IA).
- Frequência de baixas (estoque vivo) e uso da lista no mercado.
