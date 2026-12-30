import {
  DashboardStatsResponseSchema,
  NotificationListResponseSchema,
  NotificationReadAllResponseSchema,
  NotificationResponseSchema,
  NotificationUnreadCountResponseSchema,
  ProductBatchResponseSchema,
  PushConfigResponseSchema,
} from '@estoque/contracts';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { TransactionalUnitOfWork } from '../src/modules/notifications/adapters/out/persistence/transactional-unit-of-work.js';
import { FCM_GATEWAY } from '../src/modules/notifications/application/ports/push-devices.js';
import { PUSH_GATEWAY } from '../src/modules/notifications/application/ports/push-gateway.js';
import { UNIT_OF_WORK } from '../src/modules/notifications/application/ports/unit-of-work.js';
import { EvaluateAlerts } from '../src/modules/notifications/application/use-cases/evaluate-alerts.js';
import { PrismaService } from '../src/shared/database/prisma.service.js';
import { startContractApp, type ContractApp } from './contract-client.js';
import { FakeFcmGateway, FakePushGateway } from './notifications-fakes.js';
import { stockUser, type StockUser } from './stock-flows.js';

const BASE = '/api/notifications';
const subscription = (endpoint: string) => ({
  endpoint,
  expirationTime: null,
  keys: { p256dh: 'key', auth: 'auth' },
});

describe('notifications routes', () => {
  let app: ContractApp;
  let prisma: PrismaService;
  const gateway = new FakePushGateway();
  const fcm = new FakeFcmGateway();

  const list = (who: StockUser, query = '') =>
    app.ok(who.call('GET', BASE + query), NotificationListResponseSchema);
  const unread = async (who: StockUser) =>
    (
      await app.ok(
        who.call('GET', `${BASE}/unread-count`),
        NotificationUnreadCountResponseSchema,
      )
    ).unreadCount;
  const push = (who: StockUser, path: string, body?: object) =>
    app.ok(
      who.call(body ? 'POST' : 'GET', `${BASE}/push/${path}`, body),
      PushConfigResponseSchema,
    );
  const stored = (who: StockUser) =>
    prisma.notification.findMany({ where: { userId: who.userId } });
  const seed = (who: StockUser, title: string, minutesAgo = 0) =>
    prisma.notification.create({
      data: {
        userId: who.userId,
        type: 'system',
        title,
        body: 'Corpo',
        createdAt: new Date(Date.now() - minutesAgo * 60_000),
      },
    });

  beforeAll(async () => {
    app = await startContractApp([
      [PUSH_GATEWAY, gateway],
      [FCM_GATEWAY, fcm],
    ]);
    prisma = app.get(PrismaService);
  });
  afterAll(() => app.close());

  it('lists only my notifications, newest first [CA-01]', async () => {
    const me = await stockUser(app);
    const other = await stockUser(app);
    await seed(me, 'old', 30);
    const mid = await seed(me, 'mid', 20);
    await seed(me, 'new', 10);
    await seed(other, 'theirs');
    await prisma.notification.update({
      where: { id: mid.id },
      data: { readAt: new Date() },
    });

    const first = await list(me, '?limit=2');
    expect(first.notifications.map((n) => n.title)).toEqual(['new', 'mid']);
    expect(first.unreadCount).toBe(2);
    const second = await list(me, `?limit=2&cursor=${first.nextCursor}`);
    expect(second.notifications.map((n) => n.title)).toEqual(['old']);
    expect(second.nextCursor).toBeNull();
    const only = await list(me, '?unreadOnly=true');
    expect(only.notifications.map((n) => n.title)).toEqual(['new', 'old']);
    await app.fail(me.call('GET', `${BASE}?cursor=bad`), 422);
    await app.fail(me.call('GET', `${BASE}?limit=0`), 422);
  });

  it('marks one and then all as read [CA-02]', async () => {
    const me = await stockUser(app);
    const other = await stockUser(app);
    const { id } = await seed(me, 'a');
    await seed(me, 'b');
    const theirs = await seed(other, 'c');

    const { notification } = await app.ok(
      me.call('POST', `${BASE}/${id}/read`, {}),
      NotificationResponseSchema,
    );
    expect(notification.unread).toBe(false);
    expect(await unread(me)).toBe(1);
    await app.fail(
      me.call('POST', `${BASE}/${theirs.id}/read`, {}),
      404,
      'Notificação não encontrada',
    );
    await app.fail(me.call('POST', `${BASE}/abc/read`, {}), 404);
    expect(
      await app.ok(
        me.call('POST', `${BASE}/read-all`, {}),
        NotificationReadAllResponseSchema,
      ),
    ).toEqual({ updated: 1, unreadCount: 0 });
    expect(await unread(other)).toBe(1);
  });

  it('registers and removes push subscriptions [CA-05]', async () => {
    const me = await stockUser(app);
    const endpoint = 'https://fcm.googleapis.com/fcm/send/one';
    expect(await push(me, 'config')).toEqual({
      supported: true,
      vapidPublicKey: 'public-key',
      fcmSupported: true,
      pushEnabled: false,
      subscriptions: 0,
    });
    expect(await push(me, 'subscribe', subscription(endpoint))).toMatchObject({
      pushEnabled: true,
      subscriptions: 1,
    });
    expect(
      await push(me, 'unsubscribe', {
        endpoint: 'https://example.invalid/no-subscription',
      }),
    ).toMatchObject({ subscriptions: 1 });
    expect(await push(me, 'unsubscribe', { endpoint })).toMatchObject({
      pushEnabled: false,
      subscriptions: 0,
    });
  });

  it('registers devices and delivers alerts to them [CA-01]', async () => {
    const me = await stockUser(app);
    const other = await stockUser(app);
    const token = 'device:APA91b-one';
    await push(other, 'devices', { token });
    await push(me, 'devices', { token });
    expect(await push(me, 'devices', { token })).toMatchObject({
      pushEnabled: true,
      subscriptions: 1,
    });
    expect(await push(other, 'config')).toMatchObject({ subscriptions: 0 });
    await app.fail(
      me.call('POST', `${BASE}/push/devices`, { token: 'a b' }),
      422,
    );

    await prisma.userPreferences.update({
      where: { userId: me.userId },
      data: { quietHoursEnabled: false },
    });
    await me.product('Arroz', 0);
    await unread(me);
    await app.get<TransactionalUnitOfWork>(UNIT_OF_WORK).settle();
    expect(fcm.sent.map((s) => s.token)).toEqual([token]);

    expect(await push(me, 'devices/remove', { token })).toMatchObject({
      pushEnabled: false,
      subscriptions: 0,
    });
  });

  it.each(['http://push.example.com/1', 'https://192.168.0.10/1'])(
    'rejects the endpoint %s [CA-13]',
    async (endpoint) => {
      const me = await stockUser(app);
      await app.fail(
        me.call('POST', `${BASE}/push/subscribe`, subscription(endpoint)),
        422,
      );
    },
  );

  it('alerts the household after events are delivered [CA-08]', async () => {
    const owner = await stockUser(app);
    const member = await stockUser(app);
    const householdId = await owner.household(member);
    await prisma.userPreferences.update({
      where: { userId: member.userId },
      data: { quietHoursEnabled: false },
    });
    const endpoint = 'https://fcm.googleapis.com/fcm/send/member';
    await push(member, 'subscribe', subscription(endpoint));

    const id = await owner.product('Segredo', 3, { householdId });
    await owner.stockOut(id, 3);
    expect(await stored(member)).toEqual([]);
    await app.deliver();
    await app.get<TransactionalUnitOfWork>(UNIT_OF_WORK).settle();
    for (const who of [owner, member]) {
      expect(await stored(who)).toMatchObject([
        { type: 'out_of_stock', productId: id },
      ]);
    }
    expect(gateway.sent.map((s) => s.endpoint)).toEqual([endpoint]);

    const { created } = await app.ok(
      owner.call('POST', '/api/products/batch', {
        products: [{ name: 'Café' }],
      }),
      ProductBatchResponseSchema,
      201,
    );
    await app.deliver();
    expect((await stored(member)).map((n) => n.productId)).not.toContain(
      created[0]?.id,
    );

    await owner.call('DELETE', `/api/products/${id}`);
    const events = await prisma.outboxEvent.findMany({
      where: { userId: owner.userId, type: 'CatalogChanged' },
      orderBy: { occurredAt: 'asc' },
    });
    expect(events.map((e) => e.payload)).toMatchObject([
      { reason: 'product_removed', householdId },
    ]);

    const logs = app.rawLogs.join('');
    expect(logs).toContain('notifications.created');
    expect(logs).not.toContain(endpoint);
    expect(logs).not.toContain('Segredo');
  });

  it('refreshes on read and survives monitor failures [CA-09]', async () => {
    const me = await stockUser(app);
    await me.product('Arroz', 0);
    expect(await unread(me)).toBe(1);
    await me.product('Sal', 0);
    expect((await list(me)).notifications).toHaveLength(2);
    await me.product('Café', 0);
    const stats = await app.ok(
      me.call('GET', '/api/dashboard/stats'),
      DashboardStatsResponseSchema,
    );
    expect(stats.stats.unreadNotifications).toBe(3);

    const spy = vi
      .spyOn(app.get(EvaluateAlerts), 'execute')
      .mockRejectedValue(new Error('down'));
    try {
      expect(await unread(me)).toBe(3);
      expect((await list(me)).unreadCount).toBe(3);
    } finally {
      spy.mockRestore();
    }
    expect(app.logs()).toContainEqual(
      expect.objectContaining({
        event: 'notifications.evaluation_failed',
        userId: me.userId,
      }),
    );
  });

  it('drops data with the account [CA-14]', async () => {
    const me = await stockUser(app);
    await seed(me, 'a');
    await push(me, 'subscribe', subscription('https://push.example.com/del'));
    await push(me, 'devices', { token: 'device-del' });
    await me.product('Arroz', 0);
    expect((await me.call('DELETE', '/api/users/me')).status).toBe(200);
    expect(await app.get(EvaluateAlerts).execute(me.userId)).toBe(0);
    expect(await stored(me)).toEqual([]);
    expect(
      await prisma.pushSubscription.count({ where: { userId: me.userId } }),
    ).toBe(0);
    expect(
      await prisma.pushDevice.count({ where: { userId: me.userId } }),
    ).toBe(0);
  });

  it('requires auth and documents its routes [CA-14]', async () => {
    await app.fail(app.call('GET', BASE), 401);
    await app.expectDocumented([
      ['GET', BASE],
      ['GET', `${BASE}/unread-count`],
      ['POST', `${BASE}/read-all`],
      ['POST', `${BASE}/:id/read`],
      ['GET', `${BASE}/push/config`],
      ['POST', `${BASE}/push/subscribe`],
      ['POST', `${BASE}/push/unsubscribe`],
      ['POST', `${BASE}/push/devices`],
      ['POST', `${BASE}/push/devices/remove`],
    ]);
  });
});
