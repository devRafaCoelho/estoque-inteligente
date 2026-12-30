import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { dispatch } from '../functions/dispatch.js';
import {
  createJobsApi,
  type DigestMessage,
  type JobsApi,
} from '../functions/shared.js';
import { work } from '../functions/work.js';

const now = () => new Date('2026-12-29T12:20:00Z');
const ids = [randomUUID(), randomUUID()];
const log = () => {};

function fakeApi(overrides: Record<string, unknown> = {}) {
  const calls: string[] = [];
  const api: JobsApi = {
    wakeUp: async () => void calls.push('wake'),
    run: async (job) => {
      calls.push(job);
      const result =
        overrides[job] ??
        (job.endsWith('/recipients') ? { userIds: ids } : { sent: true });
      if (result instanceof Error) throw result;
      return result as Record<string, unknown>;
    },
  };
  return { api, calls };
}

describe('dispatch', () => {
  it('runs the monitor and enqueues one message per recipient [CA-03]', async () => {
    const { api, calls } = fakeApi();
    const sent: DigestMessage[] = [];
    const enqueue = async (m: DigestMessage[]) => void sent.push(...m);
    const scheduledAt = '2026-12-29T12:20:00.000Z';
    expect(
      await dispatch(
        { scheduledAt: '2026-12-29T12:20:00Z' },
        { api, enqueue, log },
      ),
    ).toEqual({ enqueued: 2 });
    expect(calls).toEqual(['wake', 'stock-monitor', 'email-digest/recipients']);
    expect(sent).toEqual(ids.map((userId) => ({ userId, scheduledAt })));
  });

  it('still enqueues when the monitor fails, then fails', async () => {
    const { api } = fakeApi({ 'stock-monitor': new Error('down') });
    const enqueue = vi.fn(async () => {});
    await expect(dispatch({}, { api, enqueue, log, now })).rejects.toThrow(
      'down',
    );
    expect(enqueue).toHaveBeenCalledOnce();
  });

  it('rejects an invalid recipient list', async () => {
    const { api } = fakeApi({
      'email-digest/recipients': { userIds: ['../x'] },
    });
    await expect(
      dispatch({}, { api, enqueue: async () => {}, log }),
    ).rejects.toThrow(/inválida/);
  });
});

describe('work', () => {
  const record = (
    messageId: string,
    userId: string | undefined,
    scheduledAt = now().toISOString(),
  ) => ({
    messageId,
    body: JSON.stringify({ userId, scheduledAt }),
  });

  it('returns only failed messages and drops expired ones [CA-03]', async () => {
    const { api, calls } = fakeApi({
      [`email-digest/recipients/${ids[1]}`]: new Error('x'),
    });
    const result = await work(
      {
        Records: [
          record('ok', ids[0]),
          record('bad', ids[1]),
          record('old', ids[0], '2026-12-28T12:00:00Z'),
          { messageId: 'junk', body: 'nope' },
        ],
      },
      { api, log, now },
    );
    expect(result.batchItemFailures).toEqual([
      { itemIdentifier: 'bad' },
      { itemIdentifier: 'junk' },
    ]);
    expect(calls).toHaveLength(2);
  });
});

describe('jobs api', () => {
  it('waits for the API and sends the secret', async () => {
    let tries = 0;
    const api = createJobsApi({
      baseUrl: 'https://api.test/',
      secret: async () => 's',
      wait: async () => {},
      fetcher: async (url, init) => {
        if (String(url).endsWith('/health'))
          return new Response('', { status: ++tries < 2 ? 503 : 200 });
        expect(new Headers(init?.headers).get('authorization')).toBe(
          'Bearer s',
        );
        return String(url).endsWith('fail')
          ? new Response('', { status: 500 })
          : Response.json({ ok: 1 });
      },
    });
    await api.wakeUp();
    expect(await api.run('a')).toEqual({ ok: 1 });
    await expect(api.run('fail')).rejects.toThrow('HTTP 500');
  });
});
