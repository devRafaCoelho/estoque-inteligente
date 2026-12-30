import {
  isUuid,
  type DigestMessage,
  type JobsApi,
  type Log,
} from './shared.js';

export interface DispatchDeps {
  api: JobsApi;
  enqueue(messages: DigestMessage[]): Promise<void>;
  log: Log;
  now?: () => Date;
}

/** Roda o monitor e enfileira um digest por pessoa. */
export async function dispatch(
  event: { scheduledAt?: string },
  { api, enqueue, log, now = () => new Date() }: DispatchDeps,
) {
  const at = Date.parse(event.scheduledAt ?? '');
  const scheduledAt = (Number.isNaN(at) ? now() : new Date(at)).toISOString();
  await api.wakeUp();

  // Uma falha no monitor não impede o digest; a repetição é idempotente.
  let monitorError: unknown;
  try {
    const report = await api.run('stock-monitor');
    log('jobs.monitor_finished', report);
  } catch (error) {
    monitorError = error;
    log('jobs.monitor_failed', { reason: (error as Error).message });
  }

  const { userIds } = await api.run('email-digest/recipients');
  if (!Array.isArray(userIds) || !userIds.every(isUuid)) {
    throw new Error('Lista de destinatários inválida.');
  }
  await enqueue(userIds.map((userId) => ({ userId, scheduledAt })));
  log('jobs.digests_enqueued', { count: userIds.length });
  if (monitorError) throw monitorError;
  return { enqueued: userIds.length };
}
