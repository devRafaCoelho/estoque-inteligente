# ADR-0014 — Sem GraphQL, BFF, microsserviços e Kubernetes em produção

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
O material de estudo cobre GraphQL, BFF, microsserviços e Kubernetes. Aplicá-los aqui sem necessidade seria cerimônia; saber recusar com motivo também é aprendizado.

## Decisão
- **GraphQL:** não usar. Um cliente só (web e app com o mesmo código), telas com dados previsíveis; REST + contratos Zod resolvem.
- **BFF:** não usar. Não há vários tipos de cliente com necessidades diferentes nem serviços a agregar; a própria API atende o front.
- **Microsserviços:** não usar. Uma pessoa, um deploy, volume doméstico; o monolito modular mantém fronteiras fortes sem custo de rede e consistência distribuída.
- **Kubernetes em produção:** não usar. Só como laboratório local opcional (k3d/kind) para praticar objetos, probes e troubleshooting.

## Alternativas consideradas
- **Aplicar cada um para praticar** — o código mostraria padrões sem o problema que os justifica.

## Consequências
- Positivas: arquitetura proporcional ao problema; cada recusa tem argumento pronto para entrevista.
- Negativas: GraphQL e K8s em produção ficam só na teoria (ou no laboratório).
- Revisitar se: surgirem clientes de terceiros com necessidades de consulta variadas (GraphQL), clientes com necessidades muito diferentes (BFF) ou necessidade de escalar partes de forma independente (serviços/K8s).
