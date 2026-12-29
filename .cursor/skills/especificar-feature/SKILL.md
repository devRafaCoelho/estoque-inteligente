---
name: especificar-feature
description: >-
  Transforma uma ideia ou necessidade do Estoque Inteligente em spec.md
  (requisitos e critérios de aceite Dado/Quando/Então) e design.md (módulo,
  estilo arquitetural justificado, contratos, banco, conceitos aplicados) em
  docs/specs/, e registra ADRs quando há decisão de arquitetura. Use ao
  especificar, detalhar ou desenhar uma feature, módulo ou migração do Estoque
  Inteligente, antes de planejar tasks. Não implementa código.
---

# Especificar feature

Primeira etapa do fluxo do projeto: **especificar-feature → planejar-feature → executar-feature**.
Só especifica e desenha. Não cria tasks nem código.

## Fluxo

1. **Entender o pedido.** Ler a documentação de produto e arquitetura em `docs/` e o código real envolvido (rotas, services, tabelas).
2. **Perguntar só o que bloqueia.** Se houver dúvida de produto que muda requisito, perguntar ao usuário (AskQuestion). O resto decidir e registrar em "Decisões".
3. **Criar a pasta** `docs/specs/<NNN>-<slug>/` (NNN = próximo número livre em `docs/specs/`).
4. **Escrever `spec.md`** com o template de [references/templates.md](references/templates.md). Cada critério de aceite (`CA-xx`) aponta para um requisito (`RF-xx`) e precisa ser verificável por teste.
5. **Escrever `design.md`** com o template. Obrigatório:
   - Escolher o estilo arquitetural do módulo **e justificar por que não o mais simples nem o mais complexo** (ver "Escolha de estilo" abaixo).
   - Listar os conceitos aplicados com a seção do material de estudo, usando o mapa de conceitos de `docs/06-aprendizado.md` e a etapa correspondente de `docs/05-roadmap.md`.
6. **ADR.** Se o design tomar uma decisão que afeta mais de uma feature, é difícil de reverter ou rejeita uma alternativa relevante, criar `docs/adr/<NNNN>-<slug>.md` com o template e linkar no design.
7. **Índices.** Registrar a spec em `docs/specs/README.md` e cada ADR novo em `docs/adr/README.md`.
8. **Status** da spec = `rascunho`. Apresentar resumo ao usuário e pedir aprovação. Só depois de aprovada (`aprovada`) seguir para `planejar-feature`.

## Escolha de estilo arquitetural

Usar o mais simples que resolve. Registrar o motivo no design.

| Situação | Estilo |
|----------|--------|
| CRUD sem regra relevante | Camadas (controller → service → repository) |
| Regra de negócio relevante e/ou várias integrações externas (IA, SEFAZ, push, e-mail) | Hexagonal (portas e adapters) |
| Leitura agregada muito diferente da escrita (dashboard, financeiro) | CQRS nível 1–2 (query separada / view) |
| Efeito colateral em outro módulo após uma escrita | Evento de domínio + outbox |

Em specs de plataforma (infra, CI, monorepo), dizer que a escolha de estilo não se aplica e justificar as escolhas técnicas relevantes.

Não introduzir microsserviço, Kubernetes em produção ou GraphQL sem ADR que justifique.

## Regras

- Termos do domínio iguais em spec, design e código (linguagem ubíqua): intake, baixa (stock-out), lista, casa (household), preview.
- Regras de produto que não mudam sem ADR: nenhuma escrita de estoque sem preview confirmado; imagem de cupom nunca é persistida após o parse.
- Requisito não funcional só quando mensurável (ex.: "p95 < 500 ms", não "rápido").
- Fora de escopo explícito em toda spec.
- Nada de tasks, estimativas ou código neste passo.

## Ao terminar

Responder com: caminho da spec, quantos RF/CA, estilo escolhido e por quê, ADRs criados, perguntas em aberto.
