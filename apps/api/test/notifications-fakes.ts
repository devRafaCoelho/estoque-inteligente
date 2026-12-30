import { EmailChannel } from '../src/modules/notifications/adapters/out/channels/email-channel.js';
import { FcmChannel } from '../src/modules/notifications/adapters/out/channels/fcm-channel.js';
import { InAppChannel } from '../src/modules/notifications/adapters/out/channels/in-app-channel.js';
import { WebPushChannel } from '../src/modules/notifications/adapters/out/channels/web-push-channel.js';
import { Dispatcher } from '../src/modules/notifications/application/dispatcher.js';
import type {
  NotificationPage,
  NotificationQuery,
  NotificationRepository,
} from '../src/modules/notifications/application/ports/notification-repository.js';
import type { NotificationsLogger } from '../src/modules/notifications/application/ports/notifications-logger.js';
import type {
  FcmGateway,
  PushDeviceRepository,
} from '../src/modules/notifications/application/ports/push-devices.js';
import type {
  PushGateway,
  PushMessage,
  PushResult,
} from '../src/modules/notifications/application/ports/push-gateway.js';
import type { PushSubscriptionRepository } from '../src/modules/notifications/application/ports/push-subscription-repository.js';
import type { Recipients } from '../src/modules/notifications/application/ports/recipients.js';
import type { StockSource } from '../src/modules/notifications/application/ports/stock-source.js';
import type { UnitOfWork } from '../src/modules/notifications/application/ports/unit-of-work.js';
import { EvaluateAlerts } from '../src/modules/notifications/application/use-cases/evaluate-alerts.js';
import { RunNotificationJobs } from '../src/modules/notifications/application/use-cases/run-jobs.js';
import { SendDigest } from '../src/modules/notifications/application/use-cases/send-digest.js';
import type {
  StockItem,
  StockSnapshot,
} from '../src/modules/notifications/domain/alerts.js';
import type {
  Notification,
  NotificationPreferences,
  PushSubscription,
  Recipient,
} from '../src/modules/notifications/domain/notification.js';
import { NudgeWindow } from '../src/modules/notifications/domain/nudge-window.js';
import { QuietHours } from '../src/modules/notifications/domain/quiet-hours.js';
import { InMemoryEmailSender } from './in-memory-email-sender.js';

export const stockItem = (over: Partial<StockItem> = {}): StockItem => ({
  id: 'p1',
  name: 'Arroz',
  unit: 'kg',
  quantity: 0,
  minQuantity: 1,
  repurchaseDays: null,
  lastPurchasedAt: null,
  estimate: null,
  ...over,
});

export class InMemoryNotificationRepository implements NotificationRepository {
  rows: Notification[] = [];
  private of(userId: string) {
    return this.rows.filter((r) => r.userId === userId);
  }
  async lock() {}
  async recent(userId: string, since: Date) {
    return this.of(userId).filter((r) => r.createdAt >= since);
  }
  async addMany(rows: readonly Notification[]) {
    this.rows.push(...rows);
  }
  async list(userId: string, q: NotificationQuery): Promise<NotificationPage> {
    const rows = this.of(userId)
      .filter((r) => !q.unreadOnly || !r.readAt)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const from = Number(q.cursor ?? 0);
    const to = from + q.limit;
    return {
      notifications: rows.slice(from, to),
      nextCursor: to < rows.length ? String(to) : null,
    };
  }
  async countUnread(userId: string) {
    return this.of(userId).filter((r) => !r.readAt).length;
  }
  async markRead(userId: string, id: string, now: Date) {
    const i = this.rows.findIndex((r) => r.id === id && r.userId === userId);
    const row = this.rows[i];
    if (!row) return null;
    const read = { ...row, readAt: row.readAt ?? now };
    this.rows[i] = read;
    return read;
  }
  async markAllRead(userId: string, now: Date) {
    const count = await this.countUnread(userId);
    this.rows = this.rows.map((r) =>
      r.userId === userId && !r.readAt ? { ...r, readAt: now } : r,
    );
    return count;
  }
  async deleteAll(userId: string) {
    this.rows = this.rows.filter((r) => r.userId !== userId);
  }
}

export class InMemoryPushSubscriptions implements PushSubscriptionRepository {
  rows = new Map<string, PushSubscription & { userId: string }>();
  async list(userId: string) {
    return [...this.rows.values()].filter((r) => r.userId === userId);
  }
  async count(userId: string) {
    return (await this.list(userId)).length;
  }
  async save(userId: string, sub: PushSubscription) {
    this.rows.set(sub.endpoint, { ...sub, userId });
  }
  async remove(userId: string, endpoint: string) {
    if (this.rows.get(endpoint)?.userId === userId) this.rows.delete(endpoint);
  }
  async deleteAll(userId: string) {
    for (const r of await this.list(userId)) this.rows.delete(r.endpoint);
  }
}

export class FakePushGateway implements PushGateway {
  publicKey: string | null = 'public-key';
  sent: { endpoint: string; message: PushMessage }[] = [];
  results = new Map<string, PushResult>();
  async send(sub: PushSubscription, message: PushMessage): Promise<PushResult> {
    const result = this.results.get(sub.endpoint) ?? { status: 'delivered' };
    if (result.status === 'delivered') {
      this.sent.push({ endpoint: sub.endpoint, message });
    }
    return result;
  }
}

export class InMemoryPushDevices implements PushDeviceRepository {
  rows = new Map<string, string>();
  async list(userId: string) {
    return [...this.rows].filter(([, u]) => u === userId).map(([t]) => t);
  }
  async count(userId: string) {
    return (await this.list(userId)).length;
  }
  async save(userId: string, token: string) {
    this.rows.set(token, userId);
  }
  async remove(userId: string, token: string) {
    if (this.rows.get(token) === userId) this.rows.delete(token);
  }
  async deleteAll(userId: string) {
    for (const token of await this.list(userId)) this.rows.delete(token);
  }
}

export class FakeFcmGateway implements FcmGateway {
  available = true;
  sent: { token: string; message: PushMessage }[] = [];
  results = new Map<string, PushResult>();
  async send(token: string, message: PushMessage): Promise<PushResult> {
    const result = this.results.get(token) ?? { status: 'delivered' };
    if (result.status === 'delivered') this.sent.push({ token, message });
    return result;
  }
}

export class InMemoryRecipients implements Recipients {
  readonly all = new Map<string, Recipient>();
  add(userId: string, over: Partial<NotificationPreferences> = {}) {
    this.all.set(userId, {
      userId,
      email: `${userId}@example.com`,
      firstName: 'Ana',
      preferences: {
        lowStock: true,
        outOfStock: true,
        repurchase: true,
        consumptionNudge: true,
        emailDigest: true,
        pushEnabled: true,
        nudgeWindow: NudgeWindow.of(5),
        quietHours: QuietHours.of({
          enabled: true,
          start: '22:00',
          end: '08:00',
          timeZone: 'America/Sao_Paulo',
        }),
        lastDigestAt: null,
        ...over,
      },
    });
  }
  private patch(userId: string, over: Partial<NotificationPreferences>) {
    const r = this.all.get(userId);
    if (r) {
      this.all.set(userId, {
        ...r,
        preferences: { ...r.preferences, ...over },
      });
    }
  }
  async find(userId: string) {
    return this.all.get(userId) ?? null;
  }
  async activeIds() {
    return [...this.all.keys()];
  }
  async digestIds() {
    return [...this.all.values()]
      .filter((r) => r.preferences.emailDigest)
      .map((r) => r.userId);
  }
  async setPushEnabled(userId: string, pushEnabled: boolean) {
    this.patch(userId, { pushEnabled });
  }
  async claimDigest(userId: string, previous: Date | null, at: Date) {
    const last = this.all.get(userId)?.preferences.lastDigestAt ?? null;
    if (last?.getTime() !== previous?.getTime()) return false;
    this.patch(userId, { lastDigestAt: at });
    return true;
  }
  async releaseDigest(userId: string, claimed: Date, previous: Date | null) {
    if (this.all.get(userId)?.preferences.lastDigestAt === claimed) {
      this.patch(userId, { lastDigestAt: previous });
    }
  }
}

export class InMemoryStockSource implements StockSource {
  items: StockItem[] = [];
  lastOutAt: Date | null = null;
  failing = new Set<string>();
  household: string[] | null = null;
  async load(userId: string): Promise<StockSnapshot> {
    if (this.failing.has(userId)) throw new Error('stock unavailable');
    return { items: this.items, lastOutAt: this.lastOutAt };
  }
  async members(userId: string) {
    return this.household ?? [userId];
  }
}

export class ImmediateUnitOfWork implements UnitOfWork {
  private pending: (() => Promise<void>)[] = [];
  async run<T>(work: () => Promise<T>): Promise<T> {
    this.pending = [];
    const result = await work();
    for (const later of this.pending.splice(0)) await later();
    return result;
  }
  afterCommit(work: () => Promise<void>) {
    this.pending.push(work);
  }
}

export function notificationsWorld() {
  const clock = { at: new Date('2026-06-15T15:00:00Z'), now: () => clock.at };
  let seq = 0;
  const ids = { next: () => `n${++seq}` };
  const logs: string[] = [];
  const log = (name: string) => () => void logs.push(name);
  const logger: NotificationsLogger = {
    created: log('created'),
    evaluationFailed: log('evaluationFailed'),
    pushFailed: log('pushFailed'),
    deliveryFailed: log('deliveryFailed'),
    jobFinished: log('jobFinished'),
  };
  const uow = new ImmediateUnitOfWork();
  const notifications = new InMemoryNotificationRepository();
  const subscriptions = new InMemoryPushSubscriptions();
  const gateway = new FakePushGateway();
  const devices = new InMemoryPushDevices();
  const fcm = new FakeFcmGateway();
  const recipients = new InMemoryRecipients();
  const stock = new InMemoryStockSource();
  const email = new InMemoryEmailSender();
  const dispatcher = new Dispatcher(
    [
      new InAppChannel(notifications),
      new WebPushChannel(subscriptions, gateway, logger),
      new FcmChannel(devices, fcm, logger),
      new EmailChannel(email, 'https://app.example.com'),
    ],
    uow,
    logger,
  );
  const alerts = new EvaluateAlerts(
    uow,
    recipients,
    stock,
    notifications,
    dispatcher,
    clock,
    ids,
    logger,
  );
  const digest = new SendDigest(recipients, notifications, dispatcher, clock);
  const jobs = new RunNotificationJobs(recipients, alerts, digest, logger);
  recipients.add('u1');
  return {
    clock,
    logs,
    uow,
    notifications,
    subscriptions,
    gateway,
    devices,
    fcm,
    recipients,
    stock,
    email,
    alerts,
    digest,
    jobs,
  };
}
