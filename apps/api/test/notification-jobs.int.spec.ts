import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { stockUser, type StockUser } from './stock-flows.js';

const SECRET = 'jobs-secret-'.repeat(4);
const MONITOR = '/internal/jobs/stock-monitor';
const DIGEST = '/internal/jobs/email-digest';

describe('notification jobs', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  const run = async (path: string) => {
    const res = await app.call('POST', path, { token: SECRET });
    expect(res.status).toBe(200);
    return (await res.json()) as Record<string, number>;
  };
  const subscriber = async () => {
    const who = await stockUser(app);
    await prisma.userPreferences.update({
      where: { userId: who.userId },
      data: { notifyEmailDigest: true, quietHoursEnabled: false },
    });
    return who;
  };
  const count = (who: StockUser) =>
    prisma.notification.count({ where: { userId: who.userId } });

  beforeAll(async () => {
    app = await startContractApp([], { INTERNAL_JOBS_SECRET: SECRET });
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('rejects callers without a job credential [CA-10]', async () => {
    const me = await stockUser(app);
    for (const path of [MONITOR, DIGEST]) {
      await app.fail(app.call('POST', path), 401);
      await app.fail(me.call('POST', path), 401);
    }
    await app.fail(
      app.call('GET', '/api/notifications', { token: SECRET }),
      401,
    );
  });

  it('stays out of the OpenAPI document [CA-10]', async () => {
    const doc = await (await app.call('GET', '/api/docs-json')).text();
    expect(doc).toContain('/api/notifications');
    expect(doc).not.toContain('/internal');
  });

  it('monitors active accounts and sends one digest each [CA-07, CA-10, CA-12]', async () => {
    const a = await subscriber();
    const b = await subscriber();
    const gone = await subscriber();
    await a.product('Arroz', 0);
    await b.stockOut(await b.product('Sal', 2), 2);
    await gone.product('Café', 0);
    await gone.call('DELETE', '/api/users/me');

    expect(await run(MONITOR)).toMatchObject({
      events: 1,
      created: 1,
      failed: 0,
    });
    expect([await count(a), await count(b), await count(gone)]).toEqual([
      1, 1, 0,
    ]);

    const reports = await Promise.all([run(DIGEST), run(DIGEST)]);
    expect(reports.reduce((sum, r) => sum + (r.sent ?? 0), 0)).toBe(2);
    expect(await run(DIGEST)).toEqual({ users: 2, sent: 0, failed: 0 });
    const previews = app
      .logs()
      .filter(
        (l) =>
          l.event === 'email.preview' && l.template === 'notification-digest',
      );
    expect(previews).toHaveLength(2);
  });
});
