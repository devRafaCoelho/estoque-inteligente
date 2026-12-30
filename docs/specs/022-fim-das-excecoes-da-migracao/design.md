# 022 — Design: Fim das exceções da migração

## Estilo arquitetural
Mantém os estilos existentes de `inventory` e `catalog`. As decisões estão no [ADR-0032](../../adr/0032-encerramento-das-excecoes-da-migracao.md).

## Modelo de domínio
Não há.

## Contratos da API
- `ProblemDetailsSchema` sem `error` e `details`, com extensões opcionais.
- `ProductCreateRequestSchema` e `ProductUpdateRequestSchema` recusam `quantity`.
- `POST /api/products/:id/consume` e `/mark-out` removidas.
- `Idempotency-Key` obrigatório em `confirm`.

## Banco
Nenhuma migration. As origens antigas da auditoria permanecem aceitas para o histórico.

## Observabilidade
- Sem mudanças.

## Estratégia de testes
| Nível | O que cobre |
|-------|-------------|
| unit | Mapeamento de erros e serviço de produtos |
| contract | Rotas alteradas |
| manual | Documentação |

## Conceitos aplicados
- Versionamento — `06-api-rest.md` §7 — decisão de não criar `/api/v2`.
- Idempotência — `06-api-rest.md` §3 — chave obrigatória.

## Decisões
1. **`quantity` é recusado explicitamente**; ignorá-lo em silêncio esconderia a perda do saldo.
2. **O cliente de testes** envia uma chave nova por padrão nas confirmações.
3. **A obrigatoriedade fica na borda HTTP**; os casos de uso mantêm a transição atômica.
4. **Aprovação** por delegação do usuário.

## Riscos
- Se a API for publicada antes do web, o web antigo falha. O web é integrado primeiro.
