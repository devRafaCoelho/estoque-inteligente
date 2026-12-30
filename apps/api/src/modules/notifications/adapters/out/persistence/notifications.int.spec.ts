import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  startContractApp,
  type ContractApp,
} from '../../../../../../test/contract-client.js';
import { countQueries } from '../../../../../../test/count-queries.js';
import { stockUser } from '../../../../../../test/stock-flows.js';
import { PrismaService } from '../../../../../shared/database/prisma.service.js';
import {
  NOTIFICATION_REPOSITORY,
  type NotificationRepository,
} from '../../../application/ports/notification-repository.js';
import {
  PUSH_SUBSCRIPTION_REPOSITORY,
  type PushSubscriptionRepository,
} from '../../../application/ports/push-subscription-repository.js';
import {
  RECIPIENTS,
  type Recipients,
} from '../../../application/ports/recipients.js';
import {
  STOCK_SOURCE,
  type StockSource,
} from '../../../application/ports/stock-source.js';
import { EvaluateAlerts } from '../../../application/use-cases/evaluate-alerts.js';
import { InvalidNotificationCursorError } from '../../../domain/errors.js';
import type { Notification } from '../../../domain/notification.js';

describe('notifications persistence', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  let repo: NotificationRepository;
  let alerts: EvaluateAlerts;

  const note = (userId: string): Notification => ({
    id: randomUUID(),
    userId,
    type: 'system',
    title: 'Título',
    body: 'Corpo',
    productId: null,
    payload: { a: 1 },
    readAt: null,
    createdAt: new Date(),
  });

  beforeAll(async () => {
    app = await startContractApp();
    prisma = app.get(PrismaService);
    repo = app.get<NotificationRepository>(NOTIFICATION_REPOSITORY);
    alerts = app.get(EvaluateAlerts);
  });
  afterAll(() => app.close());

  it('does not duplicate alerts in parallel evaluations [CA-12]', async () => {
    const me = await stockUser(app);
    await me.product('Arroz', 0);
    const counts = await Promise.all(
      [1, 2, 3, 4].map(() => alerts.execute(me.userId)),
    );
    expect(counts.reduce((a, b) => a + b)).toBe(1);
    expect(await repo.countUnread(me.userId)).toBe(1);
  });

  it('uses a constant number of statements [CA-12]', async () => {
    const measure = async (size: number) => {
      const me = await stockUser(app);
      for (let i = 0; i < size; i++) await me.product(`Item ${i}`, 0);
      return countQueries(async () => {
        await repo.deleteAll(me.userId);
        expect(await alerts.execute(me.userId)).toBe(size);
      });
    };
    expect(await measure(6)).toBe(await measure(2));
  });

  it('pages through rows that differ only in microseconds', async () => {
    const { userId } = await stockUser(app);
    await app.sql(
      `INSERT INTO notifications (user_id, type, title, body, created_at)
       SELECT $1, 'system', g::text, 'b', '2026-01-01T00:00:00.000001Z'::timestamptz + g * interval '1 microsecond'
       FROM generate_series(1, 5) g`,
      [userId],
    );
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await repo.list(userId, {
        unreadOnly: false,
        limit: 2,
        cursor,
      });
      seen.push(...page.notifications.map((n) => n.title));
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(seen).toEqual(['5', '4', '3', '2', '1']);
    await expect(
      repo.list(userId, { unreadOnly: false, limit: 2, cursor: 'bad' }),
    ).rejects.toThrow(InvalidNotificationCursorError);
  });

  it('stores and marks notifications', async () => {
    const { userId } = await stockUser(app);
    const first = note(userId);
    await repo.addMany([first, note(userId)]);
    const now = new Date();
    expect(await repo.markRead(userId, first.id, now)).toEqual({
      ...first,
      readAt: now,
    });
    expect(
      (await repo.markRead(userId, first.id, new Date(0)))?.readAt,
    ).toEqual(now);
    expect(await repo.markRead(userId, 'nope', now)).toBeNull();
    expect(await repo.recent(userId, new Date(0))).toHaveLength(2);
    expect(await repo.markAllRead(userId, now)).toBe(1);
  });

  it('moves a subscription to its latest owner', async () => {
    const subs = app.get<PushSubscriptionRepository>(
      PUSH_SUBSCRIPTION_REPOSITORY,
    );
    const a = await stockUser(app);
    const b = await stockUser(app);
    const sub = {
      endpoint: 'https://push.example.com/1',
      p256dh: 'k',
      auth: 'a',
    };
    await subs.save(a.userId, sub, 'agent');
    await subs.save(b.userId, sub, null);
    expect(await subs.count(a.userId)).toBe(0);
    expect(await subs.list(b.userId)).toEqual([sub]);
    await subs.remove(a.userId, sub.endpoint);
    expect(await subs.count(b.userId)).toBe(1);
  });

  it('reads household stock and members [CA-08]', async () => {
    const stock = app.get<StockSource>(STOCK_SOURCE);
    const owner = await stockUser(app);
    const member = await stockUser(app);
    const householdId = await owner.household(member);
    const id = await owner.product('Arroz', 5, { householdId });
    expect((await stock.load(owner.userId)).lastOutAt).toBeNull();
    await member.stockOut(id, 1);
    const snapshot = await stock.load(owner.userId);
    expect(snapshot.lastOutAt).toBeInstanceOf(Date);
    expect(snapshot.items[0]).toMatchObject({
      id,
      quantity: 4,
      estimate: { outCount: 1 },
    });
    expect((await stock.members(member.userId, householdId)).sort()).toEqual(
      [owner.userId, member.userId].sort(),
    );
    expect(await stock.members(member.userId, randomUUID())).toEqual([]);
  });

  it('claims the digest once, even after a legacy timestamp [CA-12]', async () => {
    const recipients = app.get<Recipients>(RECIPIENTS);
    const { userId } = await stockUser(app);
    await prisma.userPreferences.update({
      where: { userId },
      data: { notifyEmailDigest: true },
    });
    await app.sql(
      `UPDATE user_preferences SET last_email_digest_at = '2026-01-01T00:00:00.123789Z' WHERE user_id = $1`,
      [userId],
    );
    expect(await recipients.digestIds()).toContain(userId);
    const previous =
      (await recipients.find(userId))?.preferences.lastDigestAt ?? null;
    const at = new Date();
    const claims = await Promise.all([
      recipients.claimDigest(userId, previous, at),
      recipients.claimDigest(userId, previous, at),
    ]);
    expect(claims.sort()).toEqual([false, true]);
    await recipients.releaseDigest(userId, at, null);
    expect(
      (await recipients.find(userId))?.preferences.lastDigestAt,
    ).toBeNull();
  });
});
