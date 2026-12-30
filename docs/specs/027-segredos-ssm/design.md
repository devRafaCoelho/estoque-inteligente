# 027 — Design: Segredos da API no SSM Parameter Store

## Estilo arquitetural
Script em `infra/scripts/`.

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
| unit | Script com SSM e Render falsos |
| manual | Leitura dos documentos |

## Conceitos aplicados
- SSM — `01-aws.md` §6

## Decisões
1. **Prefixo** `/estoque-inteligente/prod/`.
2. **Valores pela entrada padrão**, fora do histórico do shell.
3. **Aprovação** por delegação do usuário.

## Riscos
- Cópias divergem se alguém editar direto no Render.
