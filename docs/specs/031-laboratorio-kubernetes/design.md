# 031 — Design: Laboratório local de Kubernetes

## Estilo arquitetural
Manifestos simples em `labs/kubernetes/`.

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
| unit | Estrutura dos manifestos |
| manual | Execução do roteiro num cluster kind |

## Conceitos aplicados
- Kubernetes — `05-docker-kubernetes.md` §5

## Decisões
1. **kind**, que roda sobre o Docker já usado no projeto.
2. **Uma réplica**, porque o rate limit de IA é em memória.
3. **`/health` nas probes**, com uma startup probe para cobrir as migrations.
4. **Banco em `emptyDir`**, descartado junto com o cluster.
5. **Aprovação** por delegação do usuário.

## Riscos
- A imagem do nó do kind ocupa cerca de 1 GB.
