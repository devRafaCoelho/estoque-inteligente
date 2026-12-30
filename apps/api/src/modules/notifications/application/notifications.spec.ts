import { beforeEach, describe, expect, it } from 'vitest';
import {
  notificationsWorld,
  stockItem,
} from '../../../../test/notifications-fakes.js';
import { NotificationNotFoundError } from '../domain/errors.js';
import { DAY_MS } from '../domain/notification.js';
import {
  CountUnread,
  ListNotifications,
  MarkAllNotificationsRead,
  MarkNotificationRead,
} from './use-cases/inbox.js';
import { ManagePushSubscriptions } from './use-cases/push-subscriptions.js';

const sub = (n = 1) => ({
  endpoint: `https://push.example.com/${n}`,
  p256dh: 'k',
  auth: 'a',
});

let w: ReturnType<typeof notificationsWorld>;
beforeEach(() => {
  w = notificationsWorld();
  w.stock.items = [stockItem()];
});

describe('EvaluateAlerts', () => {
  it('creates each alert once [CA-03]', async () => {
    w.recipients.add('u1', { consumptionNudge: false });
    w.stock.items = [
      stockItem(),
      stockItem({ id: 'p2', quantity: 1 }),
      stockItem({
        id: 'p3',
        quantity: 9,
        repurchaseDays: 3,
        lastPurchasedAt: new Date(w.clock.at.getTime() - 4 * DAY_MS),
      }),
    ];
    expect(await w.alerts.execute('u1')).toBe(3);
    expect(await w.alerts.execute('u1')).toBe(0);
    expect(w.notifications.rows).toHaveLength(3);
  });

  it('creates a single nudge per window [CA-04]', async () => {
    w.stock.items = [stockItem({ quantity: 5 })];
    await w.alerts.execute('u1');
    await w.alerts.execute('u1');
    expect(w.notifications.rows.map((n) => n.type)).toEqual([
      'consumption_nudge',
    ]);
  });

  it('evaluates every household member and skips deleted accounts', async () => {
    w.recipients.add('u2');
    w.stock.household = ['u2', 'gone', 'u1'];
    await w.alerts.executeForHousehold('u1', 'h1');
    expect(w.notifications.rows.map((n) => n.userId)).toEqual(['u1', 'u2']);
  });
});

describe('push delivery', () => {
  it('sends new alerts to each subscription [CA-06]', async () => {
    await w.subscriptions.save('u1', sub());
    await w.alerts.execute('u1');
    expect(w.gateway.sent[0]?.message).toMatchObject({
      title: 'Arroz acabou',
      tag: 'notification:n1',
      data: { id: 'n1', url: '/notificacoes' },
    });
  });

  it('keeps the alert in app during quiet hours [CA-06]', async () => {
    await w.subscriptions.save('u1', sub());
    w.clock.at = new Date('2026-06-16T04:00:00Z');
    expect(await w.alerts.execute('u1')).toBe(1);
    expect(w.gateway.sent).toEqual([]);
  });

  it('removes expired subscriptions and logs failures [CA-06]', async () => {
    await w.subscriptions.save('u1', sub(1));
    await w.subscriptions.save('u1', sub(2));
    w.gateway.results.set(sub(1).endpoint, { status: 'expired' });
    w.gateway.results.set(sub(2).endpoint, { status: 'failed', code: 500 });
    await w.alerts.execute('u1');
    expect([...w.subscriptions.rows.keys()]).toEqual([sub(2).endpoint]);
    expect(w.logs).toContain('pushFailed');
  });

  it('toggles push with the subscriptions [CA-05]', async () => {
    const push = new ManagePushSubscriptions(
      w.uow,
      w.recipients,
      w.subscriptions,
      w.gateway,
      w.devices,
      w.fcm,
    );
    expect(await push.subscribe('u1', sub(), null)).toEqual({
      supported: true,
      vapidPublicKey: 'public-key',
      fcmSupported: true,
      pushEnabled: true,
      subscriptions: 1,
    });
    w.gateway.publicKey = null;
    expect(await push.unsubscribe('u1', sub().endpoint)).toEqual({
      supported: false,
      vapidPublicKey: '',
      fcmSupported: true,
      pushEnabled: false,
      subscriptions: 0,
    });
    expect(w.recipients.all.get('u1')?.preferences.pushEnabled).toBe(false);
  });
});

describe('native push', () => {
  it('sends alerts to devices and drops expired ones [CA-02]', async () => {
    for (const token of ['ok', 'gone', 'down'])
      await w.devices.save('u1', token);
    w.fcm.results.set('gone', { status: 'expired' });
    w.fcm.results.set('down', { status: 'failed', code: 503 });
    await w.alerts.execute('u1');
    expect(w.fcm.sent).toHaveLength(1);
    expect(w.fcm.sent[0]?.message).toMatchObject({
      title: 'Arroz acabou',
      data: { id: 'n1', productId: 'p1', url: '/notificacoes' },
    });
    expect(await w.devices.list('u1')).toEqual(['ok', 'down']);
    expect(w.logs).toContain('pushFailed');
  });

  it('respects quiet hours [CA-02]', async () => {
    await w.devices.save('u1', 'd1');
    w.clock.at = new Date('2026-06-16T04:00:00Z');
    await w.alerts.execute('u1');
    expect(w.fcm.sent).toEqual([]);
  });

  it('counts devices together with browsers [CA-01]', async () => {
    const push = new ManagePushSubscriptions(
      w.uow,
      w.recipients,
      w.subscriptions,
      w.gateway,
      w.devices,
      w.fcm,
    );
    await push.subscribe('u1', sub(), null);
    expect(await push.registerDevice('u1', 'd1')).toMatchObject({
      subscriptions: 2,
    });
    expect(await push.unsubscribe('u1', sub().endpoint)).toMatchObject({
      pushEnabled: true,
      subscriptions: 1,
    });
    expect(await push.removeDevice('u1', 'd1')).toMatchObject({
      pushEnabled: false,
      subscriptions: 0,
    });
  });
});

describe('SendDigest', () => {
  it('sends once for the same alerts [CA-07]', async () => {
    await w.alerts.execute('u1');
    w.clock.at = new Date(w.clock.at.getTime() + 1000);
    const results = await Promise.all([
      w.digest.execute('u1'),
      w.digest.execute('u1'),
    ]);
    expect(results.filter((r) => r.sent)).toHaveLength(1);
    expect(await w.digest.execute('u1')).toEqual({
      sent: false,
      reason: 'empty',
    });
    expect(w.email.sent).toHaveLength(1);
    expect(w.email.sent[0]?.text).toContain(
      'https://app.example.com/notificacoes',
    );
  });

  it('releases the claim when delivery fails [CA-07]', async () => {
    await w.alerts.execute('u1');
    w.email.failing = true;
    await expect(w.digest.execute('u1')).rejects.toThrow();
    w.email.failing = false;
    expect(await w.digest.execute('u1')).toEqual({ sent: true, count: 1 });
  });
});

describe('inbox', () => {
  it('lists and marks notifications, surviving monitor failures', async () => {
    w.stock.items = [stockItem(), stockItem({ id: 'p2' })];
    const list = new ListNotifications(w.alerts, w.notifications);
    const page = await list.execute('u1', { unreadOnly: false, limit: 10 });
    expect(page.unreadCount).toBe(2);

    const mark = new MarkNotificationRead(w.notifications, w.clock);
    await expect(mark.execute('u2', 'n1')).rejects.toThrow(
      NotificationNotFoundError,
    );
    await mark.execute('u1', 'n1');
    w.stock.failing.add('u1');
    expect(await new CountUnread(w.alerts, w.notifications).execute('u1')).toBe(
      1,
    );
    expect(w.logs).toContain('evaluationFailed');
    const all = new MarkAllNotificationsRead(w.notifications, w.clock);
    expect(await all.execute('u1')).toBe(1);
  });
});

describe('RunNotificationJobs', () => {
  it('continues after one account fails [CA-10]', async () => {
    w.recipients.add('u2');
    w.stock.failing.add('u1');
    expect(await w.jobs.monitor()).toEqual({ users: 2, created: 1, failed: 1 });
    expect(await w.jobs.digests()).toEqual({ users: 2, sent: 1, failed: 0 });
  });
});
