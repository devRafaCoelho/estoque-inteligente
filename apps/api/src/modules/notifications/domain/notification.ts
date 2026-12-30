import type { QuietHours } from './quiet-hours.js';
import type { NudgeWindow } from './nudge-window.js';

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

export type NotificationType =
  | 'low_stock'
  | 'out_of_stock'
  | 'repurchase_reminder'
  | 'consumption_nudge'
  | 'missing_consumption'
  | 'intake_ready'
  | 'system';

export type NotificationPayload = Readonly<Record<string, unknown>>;

/** Alerta planejado, ainda sem identidade. */
export interface AlertDraft {
  readonly type: NotificationType;
  readonly title: string;
  readonly body: string;
  readonly productId: string | null;
  readonly payload: NotificationPayload;
}

export interface Notification extends AlertDraft {
  readonly id: string;
  readonly userId: string;
  readonly readAt: Date | null;
  readonly createdAt: Date;
}

export interface PushSubscription {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export interface NotificationPreferences {
  readonly lowStock: boolean;
  readonly outOfStock: boolean;
  readonly repurchase: boolean;
  readonly consumptionNudge: boolean;
  readonly emailDigest: boolean;
  readonly pushEnabled: boolean;
  readonly nudgeWindow: NudgeWindow;
  readonly quietHours: QuietHours;
  readonly lastDigestAt: Date | null;
}

export interface Recipient {
  readonly userId: string;
  readonly email: string;
  readonly firstName: string;
  readonly preferences: NotificationPreferences;
}

export function isTypeEnabled(
  prefs: NotificationPreferences,
  type: NotificationType,
): boolean {
  switch (type) {
    case 'low_stock':
      return prefs.lowStock;
    case 'out_of_stock':
      return prefs.outOfStock;
    case 'repurchase_reminder':
      return prefs.repurchase;
    case 'consumption_nudge':
    case 'missing_consumption':
      return prefs.consumptionNudge;
    default:
      return true;
  }
}

/** A existência de inscrição é conferida pelo canal. */
export const allowsPush = (
  prefs: NotificationPreferences,
  type: NotificationType,
  now: Date,
): boolean =>
  prefs.pushEnabled &&
  isTypeEnabled(prefs, type) &&
  !prefs.quietHours.covers(now);
