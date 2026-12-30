import { setTimeout as sleep } from 'node:timers/promises';

export interface DigestMessage {
  userId: string;
  scheduledAt: string;
}

export const MAX_MESSAGE_AGE_MS = 12 * 60 * 60 * 1000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);

export function parseDigestMessage(body: string): DigestMessage {
  let data: Partial<DigestMessage> | null = null;
  try {
    data = JSON.parse(body) as Partial<DigestMessage> | null;
  } catch {
    // Tratado abaixo.
  }
  const { userId, scheduledAt } = data ?? {};
  if (
    !isUuid(userId) ||
    typeof scheduledAt !== 'string' ||
    Number.isNaN(Date.parse(scheduledAt))
  ) {
    throw new Error('Mensagem de digest inválida.');
  }
  return { userId, scheduledAt };
}

export type Log = (event: string, fields?: Record<string, unknown>) => void;
export const log: Log = (event, fields = {}) =>
  console.log(JSON.stringify({ event, ...fields }));

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variável ausente: ${name}.`);
  return value;
}

export interface JobsApi {
  wakeUp(): Promise<void>;
  run(job: string): Promise<Record<string, unknown>>;
}

export function createJobsApi({
  baseUrl,
  secret,
  fetcher = fetch,
  wait = sleep,
  attempts = 3,
  timeoutMs = 180_000,
}: {
  baseUrl: string;
  secret: () => Promise<string>;
  fetcher?: typeof fetch;
  wait?: (ms: number) => Promise<unknown>;
  attempts?: number;
  timeoutMs?: number;
}): JobsApi {
  const base = baseUrl.replace(/\/+$/, '');
  return {
    // O Render Free leva cerca de um minuto para acordar.
    async wakeUp() {
      for (let i = 1; i <= attempts; i += 1) {
        const res = await fetcher(`${base}/health`, {
          signal: AbortSignal.timeout(60_000),
        }).catch(() => undefined);
        await res?.body?.cancel();
        if (res?.ok) return;
        if (i < attempts) await wait(10_000);
      }
      throw new Error('A API não respondeu em /health.');
    },
    async run(job) {
      const res = await fetcher(`${base}/internal/jobs/${job}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${await secret()}` },
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) {
        await res.body?.cancel();
        throw new Error(
          `Job ${job.split('/')[0]} respondeu HTTP ${res.status}.`,
        );
      }
      return (await res.json()) as Record<string, unknown>;
    },
  };
}
