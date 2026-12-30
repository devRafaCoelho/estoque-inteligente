# ADR-0034 — Agendamento e fila na AWS, com troca gradual e segredos sincronizados do SSM

**Status:** aceita
**Data:** 2026-12-29
**Origem:** spec [025](../specs/025-aws-base-cdk/spec.md)

## Contexto
O [ADR-0012](./0012-aws-serverless-always-free.md) escolheu AWS serverless com CDK. Os jobs rodam pelo GitHub Actions ([ADR-0030](./0030-gatilhos-e-agendamento-dos-alertas.md)). Ainda não há conta AWS configurada, e a API continua no Render.

## Decisão
1. **Duas stacks numa região (`us-east-1`).** `EstoqueBudget` cria só o alarme de US$ 1 e é publicada primeiro; `EstoqueJobs` cria o restante. O e-mail do alarme é um parâmetro obrigatório do deploy.
2. **Lista de permitidos.** Uma verificação no CDK recusa qualquer tipo de recurso fora da lista, Lambda em VPC, log sem retenção de 7 dias, fila sem DLQ e permissão com `*`.
3. **Lambdas finas.** Elas só chamam `/internal/jobs/*`; as regras ficam na API. O código é empacotado com esbuild e usa o AWS SDK do runtime.
4. **Fan-out do digest.** A Lambda agendada roda o monitor, pede os destinatários e envia uma mensagem por pessoa ao SQS. O worker pede o digest de uma pessoa. A reserva condicional do digest torna a repetição segura. A mensagem leva só o id e a data do agendamento e expira em 12 horas.
5. **Falhas.** Após 3 recebimentos, a mensagem vai para a DLQ. Falhas do agendamento também vão para uma DLQ. Um alarme do CloudWatch avisa por SNS, e um script devolve as mensagens à fila.
6. **Troca gradual.** O cron do GitHub continua ativo até a variável `JOBS_SCHEDULER=aws` ser definida no repositório. O disparo manual segue disponível.
7. **SSM como fonte dos segredos.** As Lambdas leem o segredo em tempo de execução. Para a API, um script copia os parâmetros `SecureString` do SSM para as variáveis do Render.
8. **Sem parse assíncrono da foto.** O item opcional fica de fora: o S3 não está no Always Free e a imagem continua só em memória.

## Alternativas consideradas
- **Desligar o cron do GitHub no merge** — deixaria a produção sem jobs até o deploy na AWS.
- **A API ler o SSM na subida** — exigiria credenciais AWS no Render e faria a subida depender de outro serviço.
- **A API publicar no SQS** — também exigiria credenciais AWS no Render.
- **Lista de proibidos** — um recurso pago esquecido passaria.
- **Concorrência reservada na Lambda** — contas novas podem ter limite de 10 e recusar a reserva; o limite fica no mapeamento do SQS.

## Consequências
- Positivas: o merge não interrompe os jobs; recursos pagos são barrados no CI; a API não depende da AWS.
- Negativas / custos aceitos: a troca exige um passo manual; os segredos existem em duas cópias; o bootstrap do CDK cria um bucket S3 pequeno.
- O que faria revisitar a decisão: a API passar a rodar na AWS ou o volume de jobs justificar credenciais AWS na API.
