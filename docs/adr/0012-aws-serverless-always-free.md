# ADR-0012 — AWS serverless dentro do Always Free, com CDK e alarme de custo

**Status:** aceita
**Data:** 2026-11-06
**Origem:** conversa de reestruturação

## Contexto
Jobs (digest por e-mail, monitor de estoque, nudges) dependem de script manual. Há objetivo de aprender AWS (SQS, SNS, EventBridge, Lambda, SSM, IAM), mas sem gerar custo.

## Decisão
- Usar apenas serviços do **Always Free**: EventBridge Scheduler, Lambda, SQS (com DLQ), SNS se necessário, SSM Parameter Store (padrão).
- **EventBridge Scheduler → Lambda → `/internal/jobs/*`** da API (protegido por segredo) para agendamentos.
- **SQS + DLQ** para fan-out do digest e, opcionalmente, parse assíncrono da foto (S3 transitório com expiração de 1 dia — [ADR-0009](./0009-imagem-do-cupom-nao-e-persistida.md)).
- Infra **somente via AWS CDK** em `infra/`.
- Proteções antes de qualquer recurso: Budgets com alarme em US$ 1, MFA no root, usuário IAM com menor privilégio, logs com retenção de 7 dias.
- Proibidos: NAT Gateway, load balancer, EC2/ECS/RDS/ElastiCache, IPv4 público, Secrets Manager, KMS gerenciada pelo cliente, Lambda em VPC.
- Até a Etapa 9, os jobs rodam por cron do GitHub Actions chamando os mesmos endpoints internos.

## Alternativas consideradas
- **Só GitHub Actions cron** — funciona, mas não pratica AWS.
- **Render Cron Jobs** — pago.
- **API e banco na AWS (ECS + RDS)** — custo por hora; fora do objetivo de custo zero.

## Consequências
- Positivas: prática real de AWS com custo esperado zero; jobs independentes de alguém abrir o app; mensagens com falha preservadas na DLQ.
- Negativas: a conta nova começa no Free plan (fecha em ~6 meses se não for convertida para Paid plan); mais uma conta e infraestrutura para manter.
- Revisitar se: o alarme de custo disparar, ou ao fim do Free plan (converter para Paid plan ou voltar ao cron do GitHub Actions).
