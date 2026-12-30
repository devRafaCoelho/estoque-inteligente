import { describe, expect, it } from 'vitest';
import {
  historyStart,
  planAlerts,
  type RecentAlert,
  type StockEstimate,
  type StockItem,
} from './alerts.js';
import { digestBlock, selectDigest } from './digest.js';
import {
  allowsPush,
  DAY_MS,
  HOUR_MS,
  type Notification,
  type NotificationPreferences,
} from './notification.js';
import { NudgeWindow } from './nudge-window.js';
import { QuietHours } from './quiet-hours.js';

// 12h em São Paulo.
const now = new Date('2026-06-15T15:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);
const quiet = (
  start = '22:00',
  end = '08:00',
  timeZone = 'America/Sao_Paulo',
) => QuietHours.of({ enabled: true, start, end, timeZone });

const prefs = (
  over: Partial<NotificationPreferences> = {},
): NotificationPreferences => ({
  lowStock: true,
  outOfStock: true,
  repurchase: true,
  consumptionNudge: false,
  emailDigest: true,
  pushEnabled: true,
  nudgeWindow: NudgeWindow.of(5),
  quietHours: quiet(),
  lastDigestAt: null,
  ...over,
});

const item = (over: Partial<StockItem> = {}): StockItem => ({
  id: 'p1',
  name: 'Arroz',
  unit: 'kg',
  quantity: 10,
  minQuantity: 2,
  repurchaseDays: null,
  lastPurchasedAt: null,
  estimate: null,
  ...over,
});

const estimate = (over: Partial<StockEstimate> = {}): StockEstimate => ({
  outCount: 4,
  avgWeeklyUsage: 2,
  expectedCycleDays: 7,
  lastConsumedAt: ago(10 * DAY_MS).toISOString(),
  daysSinceLastOut: 10,
  overdueDays: 3,
  isOverdue: true,
  source: 'movements',
  suggestedQuantity: 2,
  ...over,
});

const plan = (
  items: StockItem[],
  opts: {
    prefs?: Partial<NotificationPreferences>;
    recent?: RecentAlert[];
    lastOutAt?: Date | null;
  } = {},
) =>
  planAlerts({
    stock: { items, lastOutAt: opts.lastOutAt ?? null },
    preferences: prefs(opts.prefs),
    recent: opts.recent ?? [],
    now,
  });

const nudging = { consumptionNudge: true };

describe('planAlerts', () => {
  const items = [
    item({ id: 'a', quantity: 2 }),
    item({ id: 'b', quantity: 0 }),
    item({ id: 'c', repurchaseDays: 7, lastPurchasedAt: ago(8 * DAY_MS) }),
    item({ id: 'd', repurchaseDays: 7, lastPurchasedAt: ago(6 * DAY_MS) }),
  ];

  it('creates low, out and repurchase alerts [CA-03]', () => {
    const alerts = plan(items);
    expect(alerts.map((a) => [a.type, a.productId])).toEqual([
      ['low_stock', 'a'],
      ['out_of_stock', 'b'],
      ['repurchase_reminder', 'c'],
    ]);
    expect(alerts[0]?.body).toBe('Restam 2 kg (mínimo 2 kg).');
    expect(alerts[2]?.payload).toMatchObject({ daysSincePurchase: 8 });
  });

  it('does not repeat an alert within 72 hours [CA-03]', () => {
    const recent = plan(items).map((a) => ({
      ...a,
      createdAt: ago(71 * HOUR_MS),
    }));
    expect(plan(items, { recent })).toEqual([]);
    const old = recent.map((a) => ({ ...a, createdAt: ago(73 * HOUR_MS) }));
    expect(plan(items, { recent: old })).toHaveLength(3);
  });

  it('respects disabled types [CA-03]', () => {
    expect(
      plan(items, {
        prefs: { lowStock: false, outOfStock: false, repurchase: false },
      }),
    ).toEqual([]);
  });

  it('keeps titles within the stored limit', () => {
    const [alert] = plan([item({ name: 'x'.repeat(250), quantity: 0 })]);
    expect(alert?.title).toHaveLength(200);
    expect(alert?.title.endsWith(' acabou')).toBe(true);
  });

  it('suggests the usual quantity for an overdue product [CA-04]', () => {
    const [alert, ...rest] = plan([item({ estimate: estimate() })], {
      prefs: nudging,
    });
    expect(rest).toEqual([]);
    expect(alert).toMatchObject({
      type: 'missing_consumption',
      productId: 'p1',
      payload: {
        action: 'quick_consume_usual',
        suggestedQuantity: 2,
        nudgeDays: 5,
      },
    });
  });

  it('groups several overdue products, most overdue first [CA-04]', () => {
    const [alert] = plan(
      [
        item({ estimate: estimate() }),
        item({
          id: 'p2',
          name: 'Feijão',
          estimate: estimate({ overdueDays: 9 }),
        }),
      ],
      { prefs: nudging },
    );
    expect(alert?.productId).toBeNull();
    expect(alert?.body).toContain('Feijão e Arroz estão');
    expect(alert?.payload.productIds).toEqual(['p2', 'p1']);
  });

  it('falls back to the general nudge without recent outs [CA-04]', () => {
    const [alert] = plan([item()], { prefs: nudging });
    expect(alert).toMatchObject({
      type: 'consumption_nudge',
      payload: { action: 'open_quick_consume', productsWithStock: 1 },
    });
    expect(plan([item()], { prefs: nudging, lastOutAt: ago(DAY_MS) })).toEqual(
      [],
    );
  });

  it('allows one nudge of either kind per window [CA-04]', () => {
    const recent: RecentAlert[] = [
      {
        type: 'consumption_nudge',
        productId: null,
        createdAt: ago(4 * DAY_MS),
      },
    ];
    expect(
      plan([item({ estimate: estimate() })], { prefs: nudging, recent }),
    ).toEqual([]);
    expect(historyStart(prefs(), now)).toEqual(ago(5 * DAY_MS));
    expect(
      historyStart(prefs({ nudgeWindow: NudgeWindow.of(1) }), now),
    ).toEqual(ago(3 * DAY_MS));
  });
});

describe('NudgeWindow', () => {
  it('clamps to 1..30 days', () => {
    expect([0, 7, 90, NaN].map((d) => NudgeWindow.of(d).days)).toEqual([
      1, 7, 30, 5,
    ]);
  });
});

describe('QuietHours', () => {
  it('handles overnight and daytime ranges [CA-06]', () => {
    expect(quiet().covers(now)).toBe(false);
    expect(quiet().covers(new Date('2026-06-16T03:00:00Z'))).toBe(true);
    expect(quiet('11:00', '13:00').covers(now)).toBe(true);
    expect(quiet('13:00', '13:00').covers(now)).toBe(true);
    expect(
      allowsPush(
        prefs({ quietHours: quiet('11:00', '13:00') }),
        'low_stock',
        now,
      ),
    ).toBe(false);
  });

  it('falls back to the default time zone', () => {
    expect(quiet('11:00', '13:00', 'Mars/Olympus').covers(now)).toBe(true);
  });
});

describe('digest', () => {
  const note = (i: number, over: Partial<Notification> = {}): Notification => ({
    id: String(i),
    userId: 'u1',
    type: 'system',
    title: 't',
    body: 'b',
    productId: null,
    payload: {},
    readAt: null,
    createdAt: ago(i * HOUR_MS),
    ...over,
  });

  it('selects at most 20 unread alerts after the last digest [CA-07]', () => {
    const all = Array.from({ length: 30 }, (_, i) => note(i + 1));
    expect(selectDigest(all, null)).toHaveLength(20);
    expect(selectDigest(all, ago(3 * HOUR_MS)).map((n) => n.id)).toEqual([
      '1',
      '2',
    ]);
    expect(selectDigest([note(1, { readAt: now })], null)).toEqual([]);
  });

  it('blocks when disabled or quiet [CA-07]', () => {
    expect(digestBlock(prefs(), now)).toBeNull();
    expect(digestBlock(prefs({ emailDigest: false }), now)).toBe('disabled');
    expect(
      digestBlock(prefs({ quietHours: quiet('11:00', '13:00') }), now),
    ).toBe('quiet_hours');
  });
});
