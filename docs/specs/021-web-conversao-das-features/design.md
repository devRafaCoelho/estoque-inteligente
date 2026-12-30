# 021 — Design: Conversão das features do web

## Estilo arquitetural
Organização por feature, conforme o ADR-0031. Não há camada de domínio no front: as regras de negócio ficam na API.

## Modelo de domínio
Não há.

## Contratos da API
O web passa a usar `POST /api/intakes`, `POST /api/stock-outs`, `DELETE /api/users/me` e `PATCH /api/shopping-lists/items/:id`, todos existentes. Fluxos de saldo no [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md).

## Banco
Nenhuma migration.

## Observabilidade
- Sem mudanças.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Schemas de formulário, chaves de idempotência, planejamento de rascunhos e testes migrados |
| browser | Fluxos principais |

## Conceitos aplicados
- Idempotência — `06-api-rest.md` §3 — chave por conteúdo da confirmação.

## Decisões
1. **Uma spec para todas as features**, com uma task por área, porque a maior parte é conversão repetitiva.
2. **Autenticação, conta e casa** ficam juntas em `account`; entrada e baixa, em `inventory`.
3. **Marcação otimista** na lista, desfeita se a gravação falhar.
4. **Arquivos vazios** de estilo e texto herdados são descartados.
5. **Aprovação** por delegação do usuário.

## Riscos
- Regressões visuais ou de comportamento escapam do compilador; a validação no navegador cobre os fluxos principais.
