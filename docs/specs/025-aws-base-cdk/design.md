# 025 — Design: Base AWS em CDK com proteção de custo

## Estilo arquitetural
Pacote `@estoque/infra` no workspace pnpm.

## Modelo de domínio
Não há.

## Contratos da API
Nenhuma rota nova.

## Banco
Nenhuma migration.

## Observabilidade
- Sem mudanças.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Asserções sobre o template sintetizado |
| manual | Leitura do README |

## Conceitos aplicados
- IAM e menor privilégio — `01-aws.md` §1
- IaC — `01-aws.md` §9.7

## Decisões
1. **Stacks sem conta fixa**, para sintetizar no CI sem credenciais.
2. **Aprovação** por delegação do usuário.

## Riscos
- O CDK pode gerar políticas com `*` por padrão.
