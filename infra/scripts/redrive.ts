import { GetQueueUrlCommand, SQSClient } from '@aws-sdk/client-sqs';
import { redrive } from '../functions/queue.js';
import { QUEUES, REGION } from '../lib/settings.js';

const sqs = new SQSClient({ region: REGION });
const url = async (QueueName: string) =>
  (await sqs.send(new GetQueueUrlCommand({ QueueName }))).QueueUrl ?? '';

const result = await redrive(
  sqs,
  await url(QUEUES.digestDlq),
  await url(QUEUES.digest),
);
console.log(
  `Mensagens devolvidas: ${result.moved}. Inválidas mantidas: ${result.invalid}.`,
);
