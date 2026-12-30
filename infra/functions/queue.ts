import {
  ChangeMessageVisibilityCommand,
  DeleteMessageCommand,
  ReceiveMessageCommand,
  SendMessageBatchCommand,
  SendMessageCommand,
  type SQSClient,
} from '@aws-sdk/client-sqs';
import { parseDigestMessage, type DigestMessage } from './shared.js';
import type { BatchResult, QueueEvent } from './work.js';

export async function enqueueAll(
  sqs: SQSClient,
  QueueUrl: string,
  messages: DigestMessage[],
): Promise<void> {
  for (let i = 0; i < messages.length; i += 10) {
    const { Failed } = await sqs.send(
      new SendMessageBatchCommand({
        QueueUrl,
        Entries: messages.slice(i, i + 10).map((m, n) => ({
          Id: String(n),
          MessageBody: JSON.stringify(m),
        })),
      }),
    );
    if (Failed?.length) {
      throw new Error(`${Failed.length} mensagens não foram enfileiradas.`);
    }
  }
}

const receive = async (sqs: SQSClient, QueueUrl: string, max = 10) =>
  (
    await sqs.send(
      new ReceiveMessageCommand({
        QueueUrl,
        MaxNumberOfMessages: max,
        WaitTimeSeconds: 1,
      }),
    )
  ).Messages ?? [];

/** Faz o papel do mapeamento entre SQS e Lambda fora da AWS. */
export async function poll(
  sqs: SQSClient,
  QueueUrl: string,
  handler: (event: QueueEvent) => Promise<BatchResult>,
): Promise<number> {
  const messages = await receive(sqs, QueueUrl);
  if (!messages.length) return 0;
  const { batchItemFailures } = await handler({
    Records: messages.map((m) => ({
      messageId: m.MessageId ?? '',
      body: m.Body ?? '',
    })),
  });
  const failed = new Set(batchItemFailures.map((f) => f.itemIdentifier));
  for (const m of messages) {
    const target = { QueueUrl, ReceiptHandle: m.ReceiptHandle };
    if (failed.has(m.MessageId ?? '')) {
      await sqs.send(
        new ChangeMessageVisibilityCommand({ ...target, VisibilityTimeout: 0 }),
      );
    } else {
      await sqs.send(new DeleteMessageCommand(target));
    }
  }
  return messages.length;
}

/**
 * Devolve mensagens da DLQ à fila com data renovada. As inválidas ficam
 * na DLQ para inspeção.
 */
export async function redrive(
  sqs: SQSClient,
  from: string,
  to: string,
  { limit = 1000, now = new Date() } = {},
) {
  let moved = 0;
  let invalid = 0;
  while (moved + invalid < limit) {
    const messages = await receive(sqs, from);
    if (!messages.length) break;
    for (const m of messages) {
      let message: DigestMessage;
      try {
        message = parseDigestMessage(m.Body ?? '');
      } catch {
        invalid += 1;
        continue;
      }
      await sqs.send(
        new SendMessageCommand({
          QueueUrl: to,
          MessageBody: JSON.stringify({
            ...message,
            scheduledAt: now.toISOString(),
          }),
        }),
      );
      await sqs.send(
        new DeleteMessageCommand({
          QueueUrl: from,
          ReceiptHandle: m.ReceiptHandle,
        }),
      );
      moved += 1;
    }
  }
  return { moved, invalid };
}
