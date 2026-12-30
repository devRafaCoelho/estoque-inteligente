import {
  MAX_MESSAGE_AGE_MS,
  parseDigestMessage,
  type JobsApi,
  type Log,
} from './shared.js';

export interface QueueEvent {
  Records: { messageId: string; body: string }[];
}

export interface BatchResult {
  batchItemFailures: { itemIdentifier: string }[];
}

/** Processa cada digest e devolve à fila só os que falharam. */
export async function work(
  event: QueueEvent,
  {
    api,
    log,
    now = () => new Date(),
  }: { api: JobsApi; log: Log; now?: () => Date },
): Promise<BatchResult> {
  const batchItemFailures: BatchResult['batchItemFailures'] = [];
  for (const { messageId, body } of event.Records) {
    try {
      const { userId, scheduledAt } = parseDigestMessage(body);
      if (now().getTime() - Date.parse(scheduledAt) > MAX_MESSAGE_AGE_MS) {
        log('digest.expired', { messageId, userId });
        continue;
      }
      const outcome = await api.run(`email-digest/recipients/${userId}`);
      log('digest.processed', { messageId, userId, ...outcome });
    } catch (error) {
      log('digest.failed', { messageId, reason: (error as Error).message });
      batchItemFailures.push({ itemIdentifier: messageId });
    }
  }
  return { batchItemFailures };
}
