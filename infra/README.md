# infra

Agendamento dos jobs e fila do digest na AWS, com CDK ([ADR-0012](../docs/adr/0012-aws-serverless-always-free.md), [ADR-0034](../docs/adr/0034-aws-agendamento-fila-e-segredos.md)).

**Estado atual:** o código está pronto e testado localmente. Nada foi publicado na AWS.

```text
EventBridge Scheduler (9h20 e 18h20)
  └─ Lambda dispatcher ── stock-monitor na API
       └─ SQS digest (uma mensagem por pessoa) ── Lambda worker ── digest na API
            └─ após 3 falhas: DLQ ── alarme ── e-mail
```

## Verificar sem conta AWS

```bash
pnpm --filter @estoque/infra test
pnpm --filter @estoque/infra build   # sintetiza e aplica as proteções
docker compose --profile aws up -d sqs
pnpm --filter @estoque/infra rehearse
```

`lib/guardrails.ts` interrompe a síntese diante de qualquer recurso fora da lista de permitidos, Lambda em VPC, log sem retenção de 7 dias, fila sem DLQ ou permissão com `*`.

## Preparar a conta

1. Crie a conta no Free plan e ative **MFA** no usuário root.
2. Crie um usuário no IAM Identity Center (ou um usuário IAM com MFA) para o dia a dia e configure `aws configure sso`. Não use o root.
3. Prepare o CDK uma vez: `pnpm --filter @estoque/infra cdk bootstrap aws://<conta>/us-east-1`.

## Publicar

1. Publique primeiro o alarme de custo:

   ```bash
   pnpm --filter @estoque/infra cdk deploy EstoqueBudget --parameters AlertEmail=<email>
   ```

2. Gere o segredo e grave-o no SSM e no Render:

   ```bash
   openssl rand -hex 32 | tr -d '\n' | pnpm --silent --filter @estoque/infra secrets set INTERNAL_JOBS_SECRET
   RENDER_API_KEY=<chave> RENDER_SERVICE_ID=<srv-...> pnpm --filter @estoque/infra secrets sync --apply
   ```

   Dispare um deploy no Render.

3. Confira as mudanças e publique:

   ```bash
   pnpm --filter @estoque/infra cdk diff EstoqueJobs
   pnpm --filter @estoque/infra cdk deploy EstoqueJobs --parameters AlertEmail=<email>
   ```

   Confirme a assinatura recebida por e-mail.

4. Teste: `aws lambda invoke --function-name estoque-inteligente-dispatcher --region us-east-1 saida.json`.
5. Desligue o cron do GitHub: `gh variable set JOBS_SCHEDULER --body aws`.

`-c apiUrl=https://...` troca o endereço da API.

## Operar

- **DLQ do digest:** veja `digest.failed` no CloudWatch, corrija a causa e rode `pnpm --filter @estoque/infra redrive`. Mensagens com mais de 12 horas são descartadas; o redrive renova a data.
- **DLQ do agendamento:** veja os logs de `estoque-inteligente-dispatcher`, invoque a função de novo e limpe a fila.
- **Voltar ao GitHub:** `gh variable delete JOBS_SCHEDULER` e `pnpm --filter @estoque/infra cdk destroy EstoqueJobs`.

## Segredos

O SSM guarda os segredos em `/estoque-inteligente/prod/<NOME>` como `SecureString`.

```bash
pnpm --filter @estoque/infra secrets list
pnpm --filter @estoque/infra secrets sync          # só mostra o plano
pnpm --filter @estoque/infra secrets sync --apply  # grava no Render
```

A sincronização não apaga variáveis. Edite os segredos sempre pelo SSM, para as cópias não divergirem.
